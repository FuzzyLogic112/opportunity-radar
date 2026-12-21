from math import isfinite

PAY={
'Freelancer':(2,'首次提现处理前有 15 天等待，先确认里程碑已注资','https://www.freelancer.com/support/payments/15-day-delay-for-withdrawals?w=f'),
'猪八戒':(3,'先查保证金状态，不足时可能延迟 15–90 天到账','https://rule.zbj.com/ruleshow-0?categoryId=278&pid=148'),
'Upwork':(6,'固定价审核最长 14 天，释放后另有 5 天安全期','https://support.upwork.com/hc/en-us/articles/211063718-How-payments-for-milestones-and-fixed-price-contracts-work'),
'Guru':(4,'核对 SafePay 是否已注资，提现时间待确认','https://www.guru.com/safepay/'),
'PeoplePerHour':(2,'发票付款后仍有清算期，查账户可提现日','https://support.peopleperhour.com/hc/en-us/articles/205218327-How-long-does-it-take-for-my-payment-to-be-approved')}
def rank(x):
    b=x['bids']
    if b is not None and (type(b)!=int or b<0):raise ValueError('投标数')
    c=10 if b is None else round(35/(1+b/12))
    pay,note,link=PAY.get(x['site'],(3,'回款周期未知，确认担保、验收和提现条件',''))
    if x['funded'] and x.get('proof'):pay+=7
    if x.get('quick') and x.get('proof'):pay+=6
    pay=min(pay,20)
    h=x['hours']
    if not all(isfinite(i) and i>0 for i in [x['price'],x['fx'],h]) or not 0<=x['cost']<x['price']*x['fx']*.85:raise ValueError('估值')
    speed=10 if h<=3 else 7 if h<=8 else 3
    clarity=x['clarity']
    if clarity not in [0,5,10,15]:raise ValueError('范围评分')
    fit=clarity+(5 if x['open'] else 0)+(5 if x['repeat'] else 0)
    rate=round((x['price']*x['fx']*.85-x['cost'])/h)
    money=min(10,round(rate/18))
    x.update(rate=rate,pay=note,rule=link,parts=[c,fit,pay,speed,money],low=b is not None and b<=10)
    return sum(x['parts'])

