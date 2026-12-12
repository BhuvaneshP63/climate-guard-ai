import json,unittest
from unittest.mock import patch
from app import motorcycle_directions,AssessmentError
class MotorcycleTests(unittest.TestCase):
 def test_single_route_recovery(self):
  q=dict(costing="motorcycle",alternates=2,locations=[{"lat":11,"lon":77},{"lat":12,"lon":78}])
  with patch.dict("os.environ",CLIMATEGUARD_MOTORCYCLE_BACKUP_URL="https://backup.example/route"), patch("app.fetch",side_effect=[AssessmentError("timeout"),{"routes":[{}]}]) as f:
   self.assertEqual(motorcycle_directions("primary",q),{"routes":[{}],"bikeProvider":"backup"})
   endpoint,params,_=f.call_args.args
   self.assertEqual(endpoint,"https://backup.example/route")
   self.assertEqual(json.loads(params["json"]),{**q,"alternates":0})
 def test_both_unavailable(self):
  with patch("app.fetch",side_effect=AssessmentError("timeout")) as f, self.assertRaises(AssessmentError) as err:
   motorcycle_directions("primary",{"costing":"motorcycle"})
  self.assertEqual(err.exception.status,503)
  self.assertEqual(f.call_count,2)

 def test_independent_motorcycle_provider(self):
  query = dict(costing="motorcycle", locations=[{"lat":11,"lon":77},{"lat":12,"lon":78}])
  with patch.dict("os.environ", {"CLIMATEGUARD_STADIA_API_KEY":"test", "CLIMATEGUARD_MOTORCYCLE_BACKUP_URL":""}), patch("app.fetch", side_effect=AssessmentError("timeout")), patch("app.requests.post") as post:
   post.return_value.status_code = 200
   post.return_value.json.return_value = {"trip":{"legs":[{"shape":"??AC","maneuvers":[{"instruction":"Turn left","begin_shape_index":1}]}],"summary":{"length":2.3,"time":600}}}
   result = motorcycle_directions("primary", query)
   self.assertEqual(result["bikeProvider"], "Stadia backup")
   route = result["routes"][0]
   self.assertEqual(route["distance"], 2300)
   self.assertEqual(route["legs"][0]["steps"][0]["maneuver"]["location"], [0.000002,0.000001])
   post.assert_called_once_with("https://api.stadiamaps.com/route/v1", json={**query, "units":"kilometers"}, headers={"Authorization":"Stadia-Auth test"}, timeout=15)
   post.return_value.status_code = 400
   post.return_value.json.return_value = {"error":"No suitable edges near location"}
   with self.assertRaisesRegex(AssessmentError, "No suitable edges"):
    motorcycle_directions("primary", query)
   post.return_value.status_code = 401
   with self.assertRaisesRegex(AssessmentError, "Stadia rejected"):
    motorcycle_directions("primary", query)
