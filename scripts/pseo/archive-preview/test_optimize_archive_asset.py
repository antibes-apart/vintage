import hashlib
import importlib.util
import tempfile
import unittest
from pathlib import Path

from PIL import Image

spec = importlib.util.spec_from_file_location("optimizer", Path(__file__).with_name("optimize-archive-asset.py"))
optimizer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(optimizer)


class OptimizeTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.base = Path(self.temp.name)
        self.root, self.out = self.base/"source", self.base/"preview"
        self.key = "/items/example/01.jpg"
        self.asset = self.root/self.key.lstrip("/")
        self.asset.parent.mkdir(parents=True)
        Image.effect_noise((1200, 800), 85).convert("RGB").save(self.asset, "JPEG", quality=98)
        self.pin = hashlib.sha256(self.asset.read_bytes()).hexdigest()
        self.entry = dict(rights="cleared", ownerId="fixture", width=1200, height=800, sha256=self.pin)
        self.policy = {"assets": {self.key:self.entry}}

    def tearDown(self):
        self.temp.cleanup()

    def process(self, suffix=None):
        return optimizer.optimize(self.root, self.out, self.policy, suffix or self.key, "fixture")

    def test_pinned_input_produces_smaller_deterministic_metadata_free_webp(self):
        r = self.process()
        self.assertEqual([x["width"] for x in r["variants"]],[480,800])
        self.assertEqual(r,self.process())
        for v in r["variants"]:
            target=self.out/v["path"].lstrip("/")
            data=target.read_bytes()
            self.assertEqual(hashlib.sha256(data).hexdigest(),v["sha256"])
            self.assertLess(len(data),r["sourceBytes"])
            with Image.open(target) as converted:
                self.assertEqual(converted.size,(v["width"],v["height"]))
                self.assertEqual(converted.format,"WEBP")
                self.assertNotIn("exif", converted.info)
                self.assertNotIn("xmp", converted.info)
        self.assertEqual(hashlib.sha256(self.asset.read_bytes()).hexdigest(),self.pin)

    def test_no_write_without_rights_owner_hash_or_valid_site_path(self):
        for key,bad in [("rights","unknown"),("ownerId","other"),("sha256","1"*64),("width",1100)]:
            old=self.entry[key]
            self.entry[key]=bad
            with self.assertRaises(ValueError):
                self.process()
            self.entry[key]=old
            self.assertFalse(self.out.exists())
        with self.assertRaises(ValueError):
            self.process("/photos/1.jpg")

    def test_refuses_source_tree_outputs(self):
        with self.assertRaises(ValueError):
            optimizer.optimize(self.root,self.root/"variant",self.policy,self.key,"fixture")


if __name__ == "__main__":
    unittest.main()
