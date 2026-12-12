import os
import unittest
from tempfile import TemporaryDirectory
from unittest.mock import patch
from flask import Flask
from community import community


class CommunityTest(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        env = patch.dict(os.environ, CLIMATEGUARD_COMMUNITY_DB=folder.name+"/test.db",
                         CLIMATEGUARD_ADMIN_TOKEN="x"*32)
        env.start()
        self.addCleanup(env.stop)
        app = Flask(__name__)
        app.register_blueprint(community)
        self.client = app.test_client()

    def test_review(self):
        url = "/api/community/reports"
        auth = {"Authorization":"Bearer "+"x"*32}
        self.assertEqual(self.client.post(url,json=dict(district="Demo",road="Test",kind="blocked")).status_code,201)
        self.assertEqual(self.client.get(url).json,[])
        self.assertEqual(self.client.get(url+"?review=1").status_code,403)
        row = self.client.get(url+"?review=1",headers=auth).json[0]
        action = url+"/"+row["id"]+"/publish"
        self.assertEqual(self.client.post(action).status_code,403)
        self.assertEqual(self.client.post(action,headers=auth).status_code,204)
        self.assertEqual(len(self.client.get(url).json),1)

    def test_share(self):
        url = "/api/community/share"
        data = self.client.post(url,json={"payload":"a"*80}).json
        item = url+"/"+data["id"]
        self.assertNotIn("owner",self.client.get(item).json)
        self.assertEqual(self.client.delete(item).status_code,403)
        self.assertEqual(self.client.delete(item,headers={"X-Share-Owner":data["owner"]}).status_code,204)
        self.assertEqual(self.client.get(item).status_code,404)

    def test_coverage(self):
        from community import district_summary
        item = dict(kind="district", district="Coimbatore", title="Test", source="https://tn.gov.in/",
                    through="2099-01-01", **{"from":"2020-01-01"})
        rows = district_summary([item,item,dict(item, through="2021-01-01", district="Chennai"),
                                 dict(item, source="https://example.org", district="Salem")])
        self.assertEqual(len(rows),38)
        self.assertEqual([(r["name"], len(r["notices"])) for r in rows if r["notices"]],[("Coimbatore",1)])
