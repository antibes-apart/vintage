const {test} = require("node:test");
const assert = require("node:assert/strict");
const {spawnSync} = require("node:child_process");
const {mkdtempSync, rmSync, readdirSync} = require("node:fs");
const path = require("node:path");
const os = require("node:os");

test("private photo screening matches complete photo sets across cohort boundaries, without exporting source fields", () => {
  const temp=mkdtempSync(path.join(os.tmpdir(),"cc-screen-"));
  const file=path.join(temp,"object photos.sqlite");
  const script=path.join(__dirname,"../scripts/pseo/archive-preview/screen-photo-sets.py");
  function run(args){return spawnSync("python3",args,{encoding:"utf8"});}
  try{
    const fixture=run(["-c",`
import sqlite3,sys
c=sqlite3.connect(sys.argv[1])
c.executescript("create table import_progress(position,object_id,list_name); create table photos(object_id,sha256,source_url);")
for p,keys in enumerate(("ab","baa","a","ax","ac","","aa","abc","ab"),1):
    ident="PRIVATE-REF-"+str(p)
    c.execute("insert into import_progress values (?,?,?)",(p,ident,"other" if p==9 else "source"))
    c.executemany("insert into photos values (?,?,?)",[(ident,k.upper()*64,"https://private.example") for k in keys])
c.commit()
`,file]);
    assert.equal(fixture.status,0,fixture.stderr);
    const ambiguous=run([script,file]);
    assert.equal(ambiguous.status,2);
    assert.equal(ambiguous.stdout,"");
    const result=run([script,file,"--list-name","source","--start","2","--end","9"]);
    assert.equal(result.status,0,result.stderr);
    const out=JSON.parse(result.stdout);
    assert.deepEqual(out,{
      range:[2,9],
      positions_seen:7,
      positions_missing:1,
      sequence_positions_seen:8,
      incomplete_or_invalid_photo_hashes:[4,6],
      fewer_than_two_distinct_photos:[3,7],
      shared_complete_photo_sets:[{positions:[1,2],distinct_photos:2}]
    });
    assert.doesNotMatch(result.stdout,/PRIVATE|https|source|[a-fA-F0-9]{64}/);
    assert.deepEqual(readdirSync(temp),["object photos.sqlite"]);
    const duplicate=run(["-c",`
import sqlite3,sys
c=sqlite3.connect(sys.argv[1]);c.execute("insert into import_progress select * from import_progress where position=1");c.commit()
`,file]);
    assert.equal(duplicate.status,0,duplicate.stderr);
    const rejected=run([script,file,"--list-name","source"]);
    assert.equal(rejected.status,2);
    assert.match(rejected.stderr,/duplicate positions/);
    assert.equal(rejected.stdout,"");
  } finally { rmSync(temp,{recursive:true,force:true}); }
});
