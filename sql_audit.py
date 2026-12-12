"""Build Excel pivot-ready independent SQLite audit and validate dashboard totals."""
import argparse
import csv
import json
import sqlite3
from pathlib import Path

from build import CATS,CHANNELS,REGIONS,source,net,margin

ROOT=Path(__file__).resolve().parent
SCHEMA="""CREATE TABLE raw_order_lines(
 order_id TEXT PRIMARY KEY,period INTEGER,day INTEGER,region INTEGER,channel INTEGER,
 category INTEGER,sku TEXT,units INTEGER,price INTEGER,markdown INTEGER,cost INTEGER,
 promo INTEGER,refunded_units INTEGER,refund_day INTEGER
);"""

def audit(lines, csv_path, snapshot_path):
    with sqlite3.connect(':memory:') as conn:
        conn.executescript(SCHEMA)
        conn.executemany('INSERT INTO raw_order_lines VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',lines)
        cur=conn.execute((ROOT/'close-audit.sql').read_text())
        result=cur.fetchall()
        output=Path(csv_path)
        idx={'orders':5,'units':6,'gross':7,'markdown':8,'refund':9,'cost':10,'recovery':11,'returned':12,'pending_return':13}
        d=json.loads(snapshot_path.read_text().split('=',1)[1].strip().rstrip(';'))
        checks=0
        for cut,x in d['summaries'].items():
            for scope,val in x.items():
                if val is None: continue
                ch,k=map(int,scope.split(':'))
                for p,view in enumerate(val[:2]):
                    found=[r for r in result if r[0]==int(cut) and r[1]==p and (ch==-1 or r[3]==ch) and (k==-1 or r[4]==k)]
                    for i,f in enumerate(d['fields']): assert sum(r[idx[f]] for r in found)==view[i],(cut,scope,p,f)
                    assert sum(r[-2] for r in found)==net(view)
                    assert sum(r[-1] for r in found)==margin(view)
                    checks+=1
        with output.open('w',newline='',encoding='utf-8') as f:
            w=csv.writer(f)
            w.writerow(x[0] for x in cur.description)
            for cut,p,reg,ch,k,*rest in result:w.writerow((cut,'Baseline' if p==0 else 'Comparison',REGIONS[reg],CHANNELS[ch],CATS[k],*rest))
    return len(result),checks

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--orders',type=int,default=320_000)
    parser.add_argument('--seed',type=int,default=7827)
    parser.add_argument('--snapshot',type=Path,default=ROOT/'sales-data.js')
    parser.add_argument('--output',type=Path,default=ROOT/'excel-close-audit.csv')
    args=parser.parse_args()
    rows,checks=audit(source(args.orders,args.seed),args.output,args.snapshot)
    print(f'{rows} Excel-ready rows; {checks} period/cut/scope comparisons agree with Python output.')

if __name__=='__main__':main()
