import json
import unittest
from pathlib import Path
from build import Order, add, bridge, cohort_groups, empty, margin, net, source, summarize

class SalesTests(unittest.TestCase):
    def test_returns_cut_and_discount(self):
        o=Order('X',1,20,0,0,0,'A',2,1000,200,600,1,1,35)
        early,late=empty(),empty()
        add(early,o,7);add(late,o,30)
        self.assertEqual((early[3],early[5],early[8]),(0,0,1))
        self.assertEqual((late[3],late[5],late[8]),(800,480,0))
        self.assertEqual(margin(late)-margin(early),-320)
        self.assertEqual(net(early)-net(late),800)
    def test_all_driver_steps_on_hand_check(self):
        a=[10,10000,500,0,5000,0,5,0,0]
        b=[20,23000,1300,800,10500,450,10,1,0]
        _,_,steps=bridge([(a,b)])
        self.assertEqual(steps,[4500,0,3000,-300,-800,-500,450])
        self.assertEqual(margin(a)+sum(steps),margin(b))
    def test_large_mix_shift_even_when_total_unchanged(self):
        a=[100,10000,0,0,4000,0,100,0,0]; b=[100,10000,0,0,6000,0,100,0,0]
        aa=[150,15000,0,0,6000,0,150,0,0]; bb=[50,5000,0,0,3000,0,50,0,0]
        self.assertEqual(bridge([(a,aa),(b,bb)])[2],[0,1000,0,0,0,0,0])
    def test_missing_support_is_not_invented(self):
        d=[10,10000,500,0,5000,0,5,0,0]
        self.assertIsNone(bridge([(empty(),d)]))
        self.assertIsNone(cohort_groups({'x':[[30,900],[2,4]]})[-1])
    def test_standardization_compares_common_mix(self):
        r=cohort_groups({'a':[[100,500],[20,120]],'b':[[20,240],[100,1300]]})
        self.assertEqual(r,[2,240,240,6,8,10])
    def test_shipped_snapshot_exact_all_selected_groups(self):
        d=json.loads(Path(__file__).with_name('sales-data.js').read_text().split('=',1)[1].strip().rstrip(';'))
        self.assertEqual(d['lines'],320000)
        self.assertEqual(d['refunds'],22214)
        self.assertEqual(d['matched'],[864,172800,172800,-923,1818,886])
        for cut,out in d['summaries'].items():
            for a,b,steps in out.values(): self.assertEqual(margin(a)+sum(steps),margin(b))
        a,b,_=d['summaries']['30']['-1:-1']
        self.assertEqual((net(a),net(b),margin(a),margin(b)),(708503126,892019557,246544162,266209739))
    def test_same_seed_identical_small_fixture(self):
        self.assertEqual(summarize(source(300,1)),summarize(source(300,1)))

if __name__=='__main__':unittest.main()
