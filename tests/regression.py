"""Isolated UI regression suite: never calls production APIs."""
import copy, json, os
from pathlib import Path
from playwright.sync_api import sync_playwright
BASE = os.environ.get('RHYTM_TEST_URL','http://127.0.0.1:4173')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']+(['--single-process','--no-zygote'] if os.environ.get('CHROMIUM_PATH') else []))
    page=browser.new_page(viewport={'width':390,'height':844},accept_downloads=True)
    page.set_default_timeout(5000)
    page.route('https://telegram.org/**',lambda r:r.abort())
    page.add_init_script("window.confirm=()=>{throw Error('Native confirm forbidden')}")
    page.route('**/api/rates',lambda r:r.fulfill(json={'date':'2026-12-20','source':'Test','rubPerUnit':{'RUB':1,'USD':100,'EUR':110}}))
    page.goto(BASE,wait_until='networkidle')
    def btn(name):return page.get_by_role('button',name=name,exact=True)
    def mod(name):
        page.locator('.bottom-nav').get_by_role('button',name='Сегодня',exact=True).click()
        page.locator('.module-card').filter(has_text=name).click()
    def prof():page.locator('.top-avatar').click()
    def store():return page.evaluate("JSON.parse(localStorage.getItem('rhytm-demo-v1'))")
    def floating_nav():
        for width in [320,390,430]:
            page.set_viewport_size({'width':width,'height':844})
            nav=page.locator('.bottom-nav')
            box=nav.bounding_box()
            assert box['x']>=9 and box['x']+box['width']<=width-9, box
            assert box['y']+box['height']<=834, box
            assert nav.evaluate("(el)=>getComputedStyle(el).borderBottomLeftRadius")=='25px'
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.set_viewport_size({'width':390,'height':844})
    floating_nav()
    seed=store()
    # Theme selection must never modify the data model.
    assert page.locator('.app').get_attribute('data-theme')=='light'
    prof();btn('Оформление').click();btn('Тёмная').click()
    assert page.locator('.app').get_attribute('data-theme')=='dark'
    assert page.locator('html').get_attribute('data-theme')=='dark'
    assert page.evaluate("getComputedStyle(document.querySelector('.app')).backgroundColor")=='rgb(8, 8, 8)'
    assert store()==seed
    page.reload(wait_until='networkidle')
    assert page.locator('.app').get_attribute('data-theme')=='dark'
    assert page.locator('.dark-week button').count()==7
    floating_nav()
    for module in ['Привычки','Задачи','Финансы','Здоровье','Настроение','Фокус','Цели']:
        mod(module)
        assert page.locator('.app').get_attribute('data-theme')=='dark'
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    mod('Здоровье');btn('Внести данные').click()
    assert page.locator('.sheet').evaluate("(el)=>getComputedStyle(el).backgroundColor")=='rgb(20, 20, 20)'
    btn('Закрыть').click()
    prof();btn('Оформление').click();btn('Светлая').click()
    assert page.locator('.app').get_attribute('data-theme')=='light'
    page.reload(wait_until='networkidle');assert page.locator('.app').get_attribute('data-theme')=='light'
    assert store()==seed
    for module,section,label,sub in [('Финансы','transactions','Продукты',None),('Привычки','habits','Выпить воду',None),('Задачи','tasks','Подготовить презентацию',None),('Задачи','projects','Личное','Проекты'),('Цели','goals','Купить новый ПК',None)]:
        mod(module)
        if sub:btn(sub).click()
        page.get_by_text(label,exact=True).first.click()
        before=len(store()['data'][section]);btn('Удалить запись').click();btn('Отмена').click()
        assert len(store()['data'][section])==before
        btn('Удалить запись').click();btn('Удалить').click();page.wait_for_timeout(100)
        assert len(store()['data'][section])==before-1, section
    prof();btn('Оформление').click();btn('USD').click();btn('Отмена').click();assert store()['profile']['currency']=='RUB'
    btn('USD').click();btn('Изменить').click();page.wait_for_timeout(100);assert store()['profile']['currency']=='USD'
    prof();btn('Данные профиля').click();page.get_by_label('Рост, см (необязательно)').fill('175,5');page.get_by_label('Вес, кг (необязательно)').fill('64,5');btn('Сохранить').click();page.wait_for_timeout(100);assert store()['profile']['height_cm']==175.5;assert store()['profile']['weight_kg']==64.5
    prof();btn('Экспорт моих данных').click()
    assert json.loads(page.get_by_label('JSON данных').input_value())==store()
    with page.expect_download() as dl:btn('Скачать / поделиться JSON').click()
    assert json.loads(Path(dl.value.path()).read_text())==store()
    btn('Закрыть').click();mod('Привычки');page.locator('.week button').first.click();assert page.locator('.list button.check').first.is_disabled()
    # Cloud transport mocked. Block every unexpected external request to avoid real data.
    state=copy.deepcopy(seed);requests=[];pending=[];control={'hold':False,'fail':False}
    page.add_init_script("""window.Telegram={WebApp:{initData:'user=%7B%22id%22%3A987654321%7D',ready(){},expand(){},HapticFeedback:{notificationOccurred(){},impactOccurred(){}}}}""")
    def api(route):
        if route.request.method=='OPTIONS':route.fulfill(status=204,headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'});return
        body=route.request.post_data_json;action=body['action'];requests.append((action,body.get('table')))
        if action in ('bootstrap','export'):result=state
        elif action=='profile':state['profile'].update(body['record']);result={'ok':True}
        elif action=='put':
            if control['hold'] and body['table']=='health_entries':pending.append((route,body));return
            if control['fail'] and body['table']=='focus_sessions':route.fulfill(status=503,json={'error':'simulated failure'},headers={'Access-Control-Allow-Origin':'*'});return
            rows=state['data'][body['table']];rows[:]=[r for r in rows if r['id']!=body['record']['id']]+[body['record']];result={'ok':True}
        elif action=='erase':
            for key in state['data']:state['data'][key]=[]
            state['profile']={'name':'Audit','currency':'RUB','accent':'purple'};result={'ok':True}
        else:raise AssertionError(action)
        route.fulfill(json=result,headers={'Access-Control-Allow-Origin':'*'})
    page.route('**/functions/v1/rhytm-api',api)
    page.reload(wait_until='networkidle');assert ('bootstrap',None) in requests
    page.clock.install()
    def start(title):
        mod('Фокус');btn('Настройки таймера').click();page.get_by_label('Рабочая сессия, минут').fill('1');page.get_by_label('Задача для фокуса').fill(title);btn('Сохранить').click();btn('Старт').click()
    def ends():page.clock.fast_forward(61000);page.wait_for_timeout(400)
    baseline=len(state['data']['focus_sessions']);start('normal');ends();assert len(state['data']['focus_sessions'])==baseline+1
    start('busy');control['hold']=True;mod('Здоровье');btn('+250 мл воды').click();page.wait_for_timeout(100);assert len(pending)==1
    ends();assert len(state['data']['focus_sessions'])==baseline+1
    r,body=pending.pop();r.fulfill(json={'ok':True},headers={'Access-Control-Allow-Origin':'*'});control['hold']=False;page.wait_for_timeout(600);assert len(state['data']['focus_sessions'])==baseline+2
    start('retry');control['fail']=True;ends();assert len(state['data']['focus_sessions'])==baseline+2
    control['fail']=False;page.clock.fast_forward(6000);page.wait_for_timeout(400);assert len(state['data']['focus_sessions'])==baseline+3
    start('reload');page.reload(wait_until='networkidle');mod('Фокус');assert btn('Пауза').is_visible();ends();assert len(state['data']['focus_sessions'])==baseline+4
    page.clock.fast_forward(6000);page.wait_for_timeout(300);assert len(state['data']['focus_sessions'])==baseline+4
    prof();btn('Экспорт моих данных').click();assert json.loads(page.get_by_label('JSON данных').input_value())==state;btn('Закрыть').click()
    btn('Удалить мои данные').click();btn('Отмена').click();assert state['data']['focus_sessions']
    btn('Удалить мои данные').click();btn('Удалить').click();page.wait_for_timeout(600);assert not state['data']['focus_sessions'];assert requests[-2:]==[('erase',None),('bootstrap',None)]
    print('PASS: 5 deletes, currency, height, export, habit history, focus normal/busy/retry/reload/dedup, cloud erase')
    browser.close()

