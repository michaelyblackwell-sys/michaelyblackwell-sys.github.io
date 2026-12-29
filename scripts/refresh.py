"""Run from the site root with paths to the rent, Part D and Medicaid repositories."""
import csv, json, sys, re
from pathlib import Path

rent, drug, aid = map(Path,sys.argv[1:])
def rows(repo,name):
    with open(repo/'data'/(name+'.csv'),encoding='utf-8-sig') as stream:
        return list(csv.DictReader(stream))

site=Path('assets/data.js')
counties=json.loads(site.read_text().split('const COUNTIES=')[1].split(';')[0])
normalize=lambda name:name.replace('’',"'")
pay={normalize(r['county_name']):r for r in rows(rent,'clean/county_rent_vs_pay')}
two={r['county_fips']:int(r['fmr_monthly']) for r in rows(rent,'raw/hud_fmr') if r['bedrooms']=='2' and r['fmr_fiscal_year']=='2027'}
for c in counties:
    row=pay[normalize(c['n'])]
    c.update(e=int(float(row['entry_annual_pay'])),r=int(row['fmr_1br_2027']),m=int(float(row['salary_needed_50_30_20'])),two=two[row['county_fips']])
assert len(counties)==len(pay)==len(two)==24
monthly=rows(aid,'clean/monthly_by_state')
places=[]
for row in sorted(rows(aid,'clean/state_scorecard'),key=lambda r:-float(r['enrollment_pct_change'])):
    history=sorted([r for r in monthly if r['state']==row['state']],key=lambda x:x['reporting_period'])
    p=dict(n=row['state_name'],quality=row['comparability'],code=row['state'])
    for key,col,start,n in [('all','total_enrollment','202303',41),('adults','adult_medicaid_enrollment','202407',25)]:
        v=[int(r[col]) for r in history if r['reporting_period']>=start]
        assert len(v)==n
        p[key+'Count']=v
        p[key]=[round(100*x/v[0],1) for x in v]
    places.append(p)
assert len(places)==7
growth=rows(drug,'clean/drug_growth')
def total(key,items=growth):
    return sum(float(r[key] or 0) for r in items)/1e9
up=[r for r in growth if float(r['spend_change'])>0]
def split(f):
    amounts=[0]*4
    for r in up:
        delta=float(r['spend_change'])
        k=1 if r['growth_driver'].startswith('New') else 3 if float(r['price_effect'] or 0)>=f*delta else 0 if float(r['volume_effect'] or 0)>=f*delta else 2
        amounts[k]+=delta/1e9
    return amounts
years={r['year']:[float(r[k])/1e9 for k in ('total_spending','glp1_spending')] for r in rows(drug,'clean/part_d_year')}
neg=rows(drug,'clean/negotiated_drugs_latest_year')
deals=[total('total_spending',[r for r in neg if r['price_effective_year']==y]) for y in ['2026','2027']]
deals.append(years['2024'][0]-sum(deals))
change=total('spend_change')
assert abs(change-years['2024'][0]+years['2020'][0])<.001
med=dict(years=years,deals=deals,drivers={k:split(k/100) for k in (50,60,70,80)},up=total('spend_change',up),net=change,price=total('price_effect'),volume=total('volume_effect'))
site.write_text('// Generated with scripts/refresh.py. County geometry and tax schedules are retained.\n'+''.join('const '+k+'='+json.dumps(v,ensure_ascii=False,separators=(',',':'))+';\n' for k,v in [('COUNTIES',counties),('PLACES',places),('PARTD',med)]))
print(med)
