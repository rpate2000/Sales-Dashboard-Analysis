"""Generate order lines and refund events, then build a browser-ready margin bridge."""
import argparse
import csv
import gzip
import json
import random
from collections import defaultdict, namedtuple
from fractions import Fraction
from pathlib import Path

Order=namedtuple('Order','order_id period day region channel category sku units price markdown cost promo refunded_units refund_day')
CHANNELS=('Store','Web','Marketplace')
REGIONS=('North','East','South','West')
CATS=('Home','Apparel','Electronics','Personal care')
CUTS=(7,30)
FIELDS=('units','gross','markdown','refund','cost','recovery','orders','returned','pending_return')
STEPNAMES=('Volume','Sales mix','List price','Markdown','Refunds','Landed cost','Cost recovery')
DAYS=28

def source(n=320_000,seed=7827):
    """Two consecutive 28-day cohorts; cents and calendar days are integers."""
    if n < 100: raise ValueError('At least 100 order lines required')
    rng=random.Random(seed)
    skus=[[rng.randint(*rng.choice(bands)) for _ in range(18)] for bands in [
      [(1200,2600),(3100,7200)],[(1300,3400),(4600,9500)],[(2500,4400),(8000,15800)],
      [(600,1500),(1700,3400)]]]
    for i in range(n):
        p=int(i >= (n*46)//100)
        day=rng.randrange(DAYS)
        ch=rng.choices(range(3),[49,34,17] if p==0 else [39,35,26])[0]
        cat=rng.choices(range(4),([28,29,25,18] if p else [32,24,20,24]))[0]
        reg=rng.randrange(4)
        sk=rng.randrange(18)
        promo=rng.random()<(.09+.11*p+.19*(ch==2)+.13*(cat==1))
        units=rng.choices((1,2,3,4), (70,21,7,2) if promo else (79,16,4,1))[0]
        base=skus[cat][sk]
        price=base*(100+2*p+2*(ch==2)-1*(ch==0))//100
        discount=price*(rng.randrange(10,24)+4*p)//100 if promo else price*rng.randrange(0,5)//100
        cost=base*(61+3*p+5*(ch==2)-4*(cat==3))//100
        likelihood=.036+.047*(cat==1)+.030*(ch==2)+.018*promo+.019*p
        quantity=0; refund_day=-1
        if rng.random()<likelihood:
            quantity=rng.randrange(1,units+1)
            lag=int(rng.triangular(2,46,20 if p else 11))
            refund_day=day+lag
        yield Order(f'LINE-{i+1:07}',p,day,reg,ch,cat,f'{cat}-{sk:02}',units,price,discount,cost,int(promo),quantity,refund_day)

def empty(): return [0]*len(FIELDS)
def add(vals,o,cut):
    returned=o.refunded_units if 0 <= o.refund_day < DAYS+cut else 0
    # 80% of landed cost on a recognized return is recoverable; balance represents handling / damaged stock.
    recovery=returned*(o.cost*80//100)
    v=(o.units,o.units*o.price,o.units*o.markdown,returned*(o.price-o.markdown),
       o.units*o.cost,recovery,1,returned,o.refunded_units-returned)
    for i,x in enumerate(v): vals[i]+=x

def margin(v): return v[1]-v[2]-v[3]-v[4]+v[5]
def net(v): return v[1]-v[2]-v[3]
def total(rows): return [sum(c) for c in zip(*rows)] if rows else empty()
def bridge(groups):
    """Path: change total volume, then distribution, then component rates, exact cents."""
    a=total([x[0] for x in groups]);b=total([x[1] for x in groups])
    if not a[0] or not b[0]: return None
    if any(not x[0][0] or not x[1][0] for x in groups): return None
    baseline=margin(a)
    volume=round(Fraction(baseline*(b[0]-a[0]),a[0]))
    signs=(1,-1,-1,-1,1)
    # Revalue current quantities at baseline cell rates, then change each component.
    mix_basis=[round(sum(Fraction(before[i]*after[0],before[0]) for before,after in groups)) for i in range(1,6)]
    mix=sum(x*s for x,s in zip(mix_basis,signs))-baseline-volume
    steps=[volume,mix]+[(b[i]-mix_basis[i-1])*signs[i-1] for i in range(1,6)]
    assert baseline+sum(steps)==margin(b)
    return [a,b,steps]

def cohort_groups(groups):
    """Descriptive comparison after standardizing to a pooled distribution of common cells."""
    valid=[(a,b) for a,b in groups.values() if a[0]>=12 and b[0]>=12]
    if not valid:return [0,0,0,0,None,None]
    n=sum(a[0]+b[0] for a,b in valid)
    weighted=lambda j:round(sum(Fraction((a[0]+b[0])*x[j][1],x[j][0]) for x in valid for a,b in [x])/n)
    s=[x for x in groups.values()]
    raw=[[sum(x[j][k] for x in s) for k in range(2)] for j in (0,1)]
    return [len(valid),n,sum(x[0] for x in raw),round(Fraction(raw[1][1],raw[1][0])-Fraction(raw[0][1],raw[0][0])),weighted(0),weighted(1)]

def summarize(rows,writer=None):
    cells=defaultdict(empty); matches=defaultdict(lambda:[[0,0],[0,0]]); weekly=defaultdict(empty)
    source_rows=0;refunds=0
    for o in rows:
        if writer: writer.writerow(o)
        source_rows+=1;refunds+=bool(o.refunded_units)
        for cut in CUTS:
            add(cells[cut,o.period,o.region,o.channel,o.category],o,cut)
            add(weekly[cut,o.period,o.day//7],o,cut)
        if o.period==1:
            vals=empty();add(vals,o,30)
            g=matches[o.sku,o.region,o.channel][o.promo]
            g[0]+=1;g[1]+=margin(vals)
    result={}
    for cut in CUTS:
        by={}
        univ=[(r,c,k) for r in range(4) for c in range(3) for k in range(4)]
        for channel in range(-1,3):
            for category in range(-1,4):
                sel=[key for key in univ if (channel<0 or channel==key[1]) and (category<0 or category==key[2])]
                g=[(cells[(cut,0,*key)],cells[(cut,1,*key)]) for key in sel]
                by[f'{channel}:{category}']=bridge(g)
        result[str(cut)]=by
    return dict(lines=source_rows, refunds=refunds, fields=FIELDS, steps=STEPNAMES, channels=CHANNELS,categories=CATS, cuts=CUTS, summaries=result,
       matched=cohort_groups(matches), weekly={str(c):[[weekly[c,p,w] for w in range(4)] for p in (0,1)] for c in CUTS})

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--orders',type=int,default=320_000)
    p.add_argument('--seed',type=int,default=7827)
    p.add_argument('--output',type=Path,default=Path('sales-data.js'))
    p.add_argument('--ledger',type=Path,help='Optional CSV.gz order/refund source ledger')
    args=p.parse_args()
    rows=source(args.orders,args.seed)
    if args.ledger:
        with gzip.open(args.ledger,'wt',newline='',encoding='utf-8') as f:
            writer=csv.writer(f);writer.writerow(Order._fields)
            out=summarize(rows,writer)
    else: out=summarize(rows)
    args.output.write_text('window.SALES = '+json.dumps(out,separators=(',',':'))+';\n')
    for cut in CUTS:
        if out["summaries"][str(cut)]["-1:-1"] is None: continue
        a,b,steps=out['summaries'][str(cut)]['-1:-1']
        print(f'+{cut} days: net {net(a)/100:,.2f} -> {net(b)/100:,.2f}; margin {margin(a)/100:,.2f} -> {margin(b)/100:,.2f}')
        print(dict(zip(STEPNAMES,[x/100 for x in steps])))
    print('lines',out['lines'],'refund-bearing lines',out['refunds'],'matched',out['matched'])

if __name__=='__main__': main()
