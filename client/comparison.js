/* Shared reader provenance. This resolver has no recommendation or approval path. */
(function(root, make){
  'use strict';
  const api=make(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.VersionCompassTrace={resolve:api.resolve,requirements:api.requirements,features:api.features};
})(globalThis.window||{},function(root){
  'use strict';
  // The register, datasets and pins are JSON values. Preserve the original
  // sorted object keys and array order, including integer and "__proto__" keys.
  function ordered(v){
    if(v===null||typeof v!=='object')return v;
    if(Array.isArray(v))return v.map(ordered);
    const result=Object.create(null);
    for(const key of Object.keys(v).sort())result[key]=ordered(v[key]);
    return result;
  }
  const canon=x=>JSON.stringify(ordered(x));
  function sameProjection(view,expected){
    // Only take the fast path if every own field agrees. A nested value
    // shared by both objects was already checked in the pinned input.
    const keys=Object.keys(view);
    if(keys.length===Object.keys(expected).length&&keys.every(k=>
        Object.hasOwn(expected,k)&&Object.is(view[k],expected[k])))return true;
    return canon(view)===canon(expected);
  }
  // Synchronous SHA-256 over canonical UTF-8 for the DOM-free comparison engine.
  // The offline compiler uses node:crypto independently for all pinned digests.
  const K=[
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ];
  const rot=(n,k)=>(n>>>k)|(n<<(32-k));
  // Only public comparison inputs matching a pinned value enter this in-memory
  // table. Re-serialize the complete ordered input on every read. Reordering
  // object keys misses this fast path and uses the same canonical digest as
  // before. Never cache selections, identities, outcomes or authorizations.
  // Dropping a pin set permits collection of its entire bounded digest table.
  const tables=new WeakMap();
  function fingerprint(value,pins,expected,identity=false){
    const text=JSON.stringify(value);
    let table=tables.get(pins);
    const previous=table?.entries.get(text);
    if(previous!==undefined)return previous;
    const hash=digest(canon(value));
    // Keep the previous total key budget. A single public record with several
    // citations can exceed 16 KiB even though the full set fits comfortably.
    if(text.length<=32768&&(identity?Object.hasOwn(pins.records,'technical-'+hash):expected===hash)){
      if(!table){table={entries:new Map(),units:0};tables.set(pins,table);}
      const entries=table.entries;
      while(entries.size>=512||table.units+text.length>512*16384){
        const oldest=entries.keys().next().value;
        table.units-=oldest.length;
        entries.delete(oldest);
      }
      entries.set(text,hash);
      table.units+=text.length;
    }
    return hash;
  }
  function digest(text){
    const bytes=typeof TextEncoder==='function'?new TextEncoder().encode(text):
      Uint8Array.from(encodeURIComponent(text).replace(/%([0-9A-F]{2})/g,(_,h)=>String.fromCharCode(parseInt(h,16))),c=>c.charCodeAt(0));
    const buf=new Uint8Array(Math.ceil((bytes.length+9)/64)*64);
    buf.set(bytes);buf[bytes.length]=128;
    const view=new DataView(buf.buffer);
    view.setUint32(buf.length-8,Math.floor(bytes.length/0x20000000));
    view.setUint32(buf.length-4,bytes.length*8);
    const state=new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
    const w=new Uint32Array(64);
    for(let offset=0;offset<buf.length;offset+=64){
      for(let i=0;i<16;i++)w[i]=view.getUint32(offset+i*4);
      for(let i=16;i<64;i++){
        const x=w[i-15],y=w[i-2];
        w[i]=w[i-16]+(rot(x,7)^rot(x,18)^(x>>>3))+w[i-7]+(rot(y,17)^rot(y,19)^(y>>>10));
      }
      let [a,b,c,d,e,f,g,h]=state;
      for(let i=0;i<64;i++){
        const t=h+(rot(e,6)^rot(e,11)^rot(e,25))+((e&f)^(~e&g))+K[i]+w[i];
        const u=(rot(a,2)^rot(a,13)^rot(a,22))+((a&b)^(a&c)^(b&c));
        h=g;g=f;f=e;e=(d+t)|0;d=c;c=b;b=a;a=(t+u)|0;
      }
      [a,b,c,d,e,f,g,h].forEach((v,i)=>state[i]+=v);
    }
    return Array.from(state,n=>n.toString(16).padStart(8,'0')).join('');
  }
  const empty=status=>({status,id:null,originalDate:null,sources:[],clearance:false});
  // Normalize the current text, not a remembered membership decision.
  // Always rescan the live release for removals and duplicate labels.
  const labels=new WeakMap();
  function key(row){
    const text=row.component,prior=labels.get(row);
    if(prior && prior.text===text)return prior.normal;
    const normal=text.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
    if(typeof text==='string')labels.set(row,{text,normal});
    return normal;
  }
  const getTrack=(data,track)=>['enterprise','cloud','migration'].includes(track)?data[track]:data.productTracks[track];
  function route(data,state,track,release,pins){
    const core=state.product==='platform', migration=core&&state.platform==='migration';
    if(!['enterprise','cloud'].includes(state.platform)&&!migration)return false;
    if(migration){
      if(!['migration','cloud'].includes(track))return false;
    }else if(core?state.platform!==track:state.product!==track||['enterprise','cloud','migration'].includes(track))return false;
    const src=getTrack(data,migration?'enterprise':track).releases;
    const dst=migration?data.cloud.releases:src;
    const from=src.indexOf(state.from),to=dst.indexOf(state.to);
    const expected=pins.paths[migration?'enterprise':track];
    if(from<0||to<0||expected!==fingerprint(src,pins,expected)||
       (migration&&pins.paths.cloud!==fingerprint(dst,pins,pins.paths.cloud)))return false;
    if(track==='migration')return release===null;
    const at=dst.indexOf(release);
    return at>(migration?-1:from)&&at<=to;
  }
  function review(registry,url){
    // Scan for duplicates on each read, including changes within the same array.
    if(!Array.isArray(registry.sources))throw new Error('missing register');
    let reference;
    for(let i=0;i<registry.sources.length;i++){
      const source=registry.sources[i];
      // Match Array.filter on a removed slot. An explicit invalid entry
      // still fails closed, as it did before.
      if(source===undefined && !(i in registry.sources))continue;
      if(source.url!==url)continue;
      if(reference)throw new Error('ambiguous reference');
      reference=source;
    }
    if(!reference)throw new Error('missing reference');
    // Pin the same exact-address questions and coverage boundaries used by
    // the reader. A sibling fragment contributes only to document inclusion.
    const {entries,questions:q}=registry.health,doc=url.split('#')[0];
    const prefix=doc+'#';
    const planned=q.additional.includes(doc)||!!(Object.prototype.propertyIsEnumerable.call(entries,url)&&entries[url]?.usage?.length)||
      Object.keys(entries).some(k=>(k===doc||k.startsWith(prefix))&&entries[k]?.usage?.length);
    return [reference,entries[url]??null,q.cards.filter(card=>card.urls.includes(url)),
      planned,q.limited.includes(url),q.sectionGaps.includes(url)];
  }
  function resolve(data,state,track,release,item,projection,pins=root.VersionCompassTechnicalPins,registry=root.VersionCompassSources){
    try{
      if(pins?.schema!==1||!registry||!route(data,state,track,release,pins))return empty('unmapped');
      const origin=getTrack(data,track);
      const records=(track==='migration'?origin:origin.releasesData[release]).technicalChanges;
      const component=item.component;
      const normalized=key(item);
      const rows=records.filter(r=>key(r)===normalized);
      if(rows.length>1)return empty('ambiguous');
      if(rows[0]!==item)return empty('unmapped');
      const dataset=['cloud','enterprise','migration'].includes(track)?'platform':'products';
      const id='technical-'+fingerprint({dataset,track,release,component},pins,null,true);
      const pin=pins.records[id];
      if(!pin)return empty('unmapped');
      const sources=[{role:'primary',url:item.source}];
      if(Object.hasOwn(item,'supportingSource'))sources.push({role:'supporting',url:item.supportingSource});
      const context={};
      const migration=state.platform==='migration';
      const expected={...item};
      let generated=false;
      if(!migration){
        delete expected.cloudAction;delete expected.cloudImplication;
        if(state.platform==='cloud'){
          if(item.cloudImplication)expected.implication=item.cloudImplication;
          if(item.cloudAction)expected.action=item.cloudAction;
          generated=!!(item.cloudImplication||item.cloudAction);
        }
      }
      if(track==='enterprise'&&release==='10.6'){
        if(component==='Enterprise 10.6 current maintenance release'){
          context.coverage=expected.coverageUpdate=origin.coverageUpdate;
          for(const k of ['source','related'])sources.push({role:'coverage-'+k,url:context.coverage[k]});
          generated=true;
        }
        if(component==='KV Store source-version prerequisite'){
          context.upgrade=origin.upgradeSources[release];
          sources.push({role:'conflict-upgrade',url:context.upgrade});
          // Wording of the generated caution is pinned separately by the compiler.
          expected.to=projection.to;expected.action=projection.action;
          generated=true;
        }
      }
      const refs=sources.map(({role,url})=>[role,url,review(registry,url)]);
      const variant=state.platform==='cloud'&&(item.cloudAction||item.cloudImplication)?'cloud':'default';
      if(pin[variant]!==fingerprint([id,item,context,refs,expected],pins,pin[variant]))return empty('changed');
      if(Object.hasOwn(projection,'milestone')){
        const prefix=track==='enterprise'?'Enterprise ':track==='cloud'?'Cloud ':'';
        expected.milestone=track==='migration'?'Enterprise → Cloud':prefix+release;
      }
      if(!sameProjection(projection,expected))return empty('changed');
      return {status:generated?'generated':item.verified?'recorded':'undated',
        id,originalDate:item.verified??null,sources,clearance:false};
    }catch{return empty('changed');}
  }
  // Each record is tied to a stable answer ID, its original location and
  // its complete ordered tuple. Generated from the retained answer map.
  // Regenerating technical evidence never updates these identities.
  const requirementPins = {"cloud/10.0.2503":[["vc-636b0e30697240fcf323","b55625091859975dfbe3c8ba417c0e2ef3cfa2d3f7059f90b8ebb5b5abccf007"],["vc-3520f4e70c66f54b5759","240a3ff86627580be406f5623a15fe9fb08d681f0e7d7a45ba056848560c600a"]],"cloud/10.1.2507":[["vc-bc324c6b1ab72e18b0ea","48d836b6606f9ec397f362d9dff90d62c1e5367ec7468b9e06ee6fd398b80806"]],"cloud/10.2.2510":[["vc-58143f5d7818a48f4ac5","66babb98c775b863a03e3b9ff68bc2713b543af59ceb4720051ffad9a3f29564"]],"cloud/10.4.2604":[["vc-99a124f6b63792cf961f","06ddeaa40aa8dd831731fa96f188fa420bfc00443c95febf332ef7dd8e5b90d4"],["vc-e89a3d852c2c5fe5e96d","27234915c2dc17b21085a37aad763b2844ac6d930e73aeeecc5699057f71a75f"],["vc-b42fede058e9ff9622df","95f6913c22276d13b4cc7dda065f9d0c2031725570f6a8fd19f1bb89767be416"],["vc-82de9b406ece484dfdd2","2972fb5658252e9d14496fdd0677bcde6ab17d633f3d6b828e95dbc0f7797769"],["vc-bbd767fcec1543a7c89a","e08d1a7b7cb41e31444518a619083444f9af68557faac89354bc12604034fb63"]],"cloud/10.5.2605":[["vc-d9e1e43b32bc594c10ad","51341c5cb8cdef7992615cbe608439cac6b54cf799b4b770cc0c3b4b4ef77dc1"],["vc-6baa0ba92e47424bdde3","2b9381bf72eca519e66558f883db071a745685b16051775a3865b1008304467b"],["vc-31aabd526a02dd08fd78","fed921953808be93813e721b45ed53ff62225683ccd83711c41c8037b4b7faf7"],["vc-111408d450eac6b635ae","696109e28b95218376e291c088d33778a9f4e3d14828e18488c01d431f9fd347"]],"cloud/10.6":[["vc-1d70a549280fd8800988","983557674b98c6fb1dfc319b02c19b2bd2ff50da2bb4076eba058ff0ae1a5167"],["vc-7567362ff17ecc8a57d8","28a18786677428cfa430983624641b061323a74d1859e9c40f0962625fde7e42"],["vc-e8c768f711c20233ded5","14ea2536e9e3e5355076173eb0c96c33c036101b7ef74f441cdb46e5f6f5eb86"],["vc-d32d8080e33c2072d9f5","d2c3b079d5a652a2a1f95ebf5102b9077858c9b12f978df6b10049ccf3d4d1e2"],["vc-edbd34f08d0f6803b374","82eb8cd6f0a4e72b91896da1cafe0db6c439599b5ce970c17acb7fa0fbf782dd"],["vc-a44e7d56b7aedc6bac4b","4b19e02dff08869ab8f00c4a6c96c1c3c9c5f84a345bf62d214cc5dbc5c91f81"],["vc-c2282a625444202d1f46","ade175dd9d305fb8216bad416c9e2c67746ee262f1005d01e6e62a9cc1ae7e4b"]],"cloud/10.7":[["vc-d46b363d755aa6c3fc7b","e145f3374eba0859dfe5fb3d26cf9ef40594bca64153c92e2f7ff2fd674c6618"],["vc-245aab035710e97651a0","615fdb51cf70f4df1c1ad5df44521a5e3bde6283634bd448fb4ef0e1bfe3054d"],["vc-dfb1e32c2c6c4a23cbdd","6cc48f51c5389bfc58a118e14615c18732225720a992703a59d256aa19dc133b"],["vc-bfc9988b1a930d5679c1","e0831b55496bf42da95b53143fe69274e9c3a5e20068bbdb0e23fb8940eda830"],["vc-0441c7e4912c464d09ce","93348eac8b31927318f022fc31f14525d584a4353e366c84b4bb1e1cebf830ec"]],"cloud/10.8":[["vc-808cd392c9a561c146a2","4ce49ce2a1ceca3c84fb1845a5253cf2e36bb52bb281f661c34674333060a5c0"]],"enterprise/10.0":[["vc-d3d651709bd90849741f","82173a65c4497938ec7eac7f47b960efecf2f16679d10e58ba963b617fa4c49e"],["vc-554134ccbc5c8a0c098a","c0e6ae61327c101d3bbbf1b393d458dc294a39ae2a7005307cc58815da1e52a6"],["vc-4a6fbcb88b9241d71d09","045480eddce5d3b8323c56e21d8844728a8585cbdfb7c3030f2bdaeef960c333"],["vc-6d197ec39821aab05b81","37a9a7aa951a9ed57cd19f5ddeb8c9e15e35f31af04fec0d7c13a4ff97cf9eb2"]],"enterprise/10.2":[["vc-c8bdf691dbd3ee435b2b","a630ebb691cb03a9ab3909db49387d35f14b19767ea1cb27f4f09ba1d3543c33"],["vc-8a4bafc5feab421b3d12","b464dd78b4ec58dda4a93a316b2eef2295cd11bb63366b79d0dfb0ea5a6ed000"],["vc-8214bb52347e6640c50f","4d3a384797d83ba819f91789c5e2576c1346c981eaeca48441722b49c1d701d0"],["vc-8c0ab41a75c9fc711a88","de9d5fec2748f9b5e5678385ce162b0fd3267c4c97d8c2cff7ce5cad0c55c379"]],"enterprise/10.4":[["vc-e09bfc62876e2914438b","4f7ebbdc81bee6548d35c9c3515102e2b5dbdca728ed2cfd921fd670cca6a974"],["vc-476fea32557c2c808ae5","06cb747d282c779d9b8d70b1289f336e30e9d00d5fc732ef69172f4a82208e03"],["vc-36b78ae8b7a56d6184c8","0c35ed770b3ce52662485458abb3c906440a6d26447e31f9d076637ec21b8819"],["vc-fcc3f778f2c0df38d6aa","3252e00b106159c7fe9d9a73fb6b0caaf4c49b124791e83538c2bf904255cd60"],["vc-95098d9712b4c42c1bbb","dec06601cb6e3f6e6c66e3f661e391575b74764db58bd8c4d72491847492baec"],["vc-8b0325c07ae926c7531c","3d0239875b50d448df606c5808533ccc9f91555ad9c72ed21e6f8906202fe8eb"],["vc-d7d8b73c70680a067bd6","d486ad953ccf7c2401567018690130cc8f16291ca76369624e53c5f2a2cbc97e"]],"enterprise/10.6":[["vc-95a26ad9d7b8800049b4","765b0c3ae88847b38c78c4613bf40961db80fad130590a9c2f1adc0216cf8412"],["vc-4849d981ac2cec7c45b0","2a5308f0dbd370c77528787f79541fc3ee7cc36132703cdd2064b31e5120e2b2"],["vc-6baf01b942bf85807970","87b935c796a945cb7dc11070f525bf9844fdf9a826da05c85ee3a3fccd3ca5ff"],["vc-2f24ad67a2ba87b41c8b","5300ea8da91df1150a8d5d8b3b7728076de71b50aeb0a1e436a31fd877c93d5b"],["vc-ebc943358b6fe0d35078","429f27208055ebc8278411628420803b95b22fd9179c7a152a231370a78b71a0"],["vc-cf60882b6dccb2cf43d8","876ec47a9cea5a7255634557a4466be05e1949cd84f058a75145832c6ac56513"],["vc-0a7ecc3e2c51456bc304","3260f44bb75d35d5f09d7dcccb4396ef1a50f51855e725641e7d6d60484055c5"],["vc-ccc9ab7e758286e1d1ac","de3b87357ca1891353645f385901323fb7a99c0e05f92728975103654965d7ce"],["vc-afe534d5c5951b4f8dc3","bab2bfc7263306ca8a0492868249d10bc1c46f66c071b8a72b7ad7a07881b549"],["vc-ab1c66dfcad091fa45a1","f194a7bb6d4db3d94f968cd5277b99c55332f4ace9db1ad1aaacdb19ca9d4300"]],"enterprise/9.0":[["vc-481289063861c31a068b","a11cde97a84db0520b48a9f0f0cd748b28c2055ea1d24b44e487423885d79be9"]],"enterprise/9.1":[["vc-30a7448101c677186f88","075e34a2362ec606f1f388a424b57ffcedd72cd8768daeb402e5fbe2d4d3cd66"],["vc-15c64c01830d8946d76e","694edf1ab430fca9792bba5411c0d82c161608fafa5d43d8bb245f3fce9f9e11"],["vc-dacb4fa82522e7e57cc2","2f2f07e88e5c1b61edd6ac47626b8c8f6de0249b5c2cb90b85175202ab4c3eaa"]],"enterprise/9.3":[["vc-8dde5f6e08e9181ab4cb","c17b112cbd9819b762a1b5c833ced77b7f9d2336ec3597cae969c18cbce2dfb8"]],"enterprise/9.4":[["vc-db0db2ae6b82557cd185","610ae8406d2a97523db82595e44eded14bd339f3209b57baa8d6607a8bfc78ff"],["vc-c50495842ec337e5b253","9ecf3d3deed7d7211897137d0b238cb447d7a19fc928689251c045269226047d"],["vc-11e66037da9378bce42b","9ae945e1f4e5a1a30f53261501618914a0f3178172a223cd1827af93d87332ab"]],"es/8.0":[["vc-01628e575cb510e1b13e","c646aeb641f93241af8e1fe1a5f0493044c775463b98a17f8421558e5311971b"],["vc-1be821f865ba01d4e8e6","443d9a59541c75f09a596fc90f19692e994f5a04a4b458cdf0c9575e71f20929"],["vc-bce53aff01ce3c954764","54f4801edc6d943b79aed00082cc743cac667b8b5159c8dda8a8a2259c049905"]],"es/8.4":[["vc-4873db420bd7b20cda15","d9805bf2839f5603d167f30e91295f0cf252ec257168205f09deb197e9960611"],["vc-fd06e15adfcd76e74bf9","111dad52b276f80817adcf4d192b15e134445e051ea6f139de24f986671f3304"]],"es/8.6":[["vc-1bd5576cf12c5b555dc6","af8f50dc5ccd2e73e9de0c4e091d29da20bf47bcf64b55fbe2776e9f782c6872"],["vc-67c5f86ff9104fbf7f66","2f1e560fcb5cbf08bc856a7b7c6f55d868f1779dac8848abaf654558d5e7e901"],["vc-78233f656dab4fae5f5e","9a71fdc77d2ace03086afb12830409930769d24cfe6223da8da9ab0a48927f10"]],"es/8.7":[["vc-e395ed10b6a3984c5299","ddeba8929accdb27e4f6fac53d198c7f525774496b8f231e8690d8b419dc2017"],["vc-4fc59a3b691c1fb4539f","6f9764b7b32ab2f33fab66501e1779f81b850d5c2857ff0921a3b07e6b2480f1"],["vc-57a460589555b9de947c","c58c580415239f303090947b59299eac45130068a3835830cd16cf4ac2b81c28"],["vc-f507e58cb71bbd5cf92e","b33881bc47a9da02bf9cad619be7e9e9218ee961e429c98b210f294397c7e844"]],"es/8.8":[["vc-c9ee41136784c4079acc","8ee95f499c53ad34c4c455eb4dc0e548a2207eb41869ef39fc329b8306a41699"],["vc-d70e2e2be8c9568e1cf9","4956986b0db3c51772a4d84b7ea5322c5da776e7473508efc5743e50cf277ea2"],["vc-7e4d188e226da808efb2","e1c0c2f5f549fa524efb8db60fb1ef3aa3d78117e801b054c5d5e7a239795cf3"],["vc-fd111ab0ac8e0d51d350","69f87a3e1308f0a388501d761760b8445a7276ef88726b0ff78d2a47f3e86a04"],["vc-7f8d9d9072e4321fc827","9c1b585a914fbb89ea22cc814d87e0a006a5347f9dacb68a99039dce467277f7"],["vc-cf971bb32f296476e5d2","365b8bd51b23f14239b14ad63bd3703d0b2bd3098b973303a6fa0af89f6a99a9"],["vc-ba42ad71f9e36e8407c9","50328e157fd5290929a4f52d205c92e89ded78bf019a055aa7700e657f6479e8"],["vc-e920b64d673cb4020c29","741a417826d71966b1c7b478ee99fb463c014c7a5d5a44e5a25d75783c1b167f"]],"es/8.9":[["vc-3320763be4a319b643f4","71c72076c541cbb1389ee4e247a6c1111cfc7594b3ce78e435e0da7ae22722f2"]],"itsi/4.19":[["vc-2d20d7252e4a88bb9cb7","d6a0759919c46e0b794f27bb2f2bd7fdd511516dd6427d96945b6edd2cdded44"]],"itsi/4.20":[["vc-5e13db6f90b3b115f2c6","719147805045512e41f46829bcd80de65a964712192135ea4dab418713351f79"]],"itsi/4.21":[["vc-a936bf7e812455e435ff","10336de77a108dd49dbc11e90deae3a37011eab5922f3871be92c3690b5bf60d"],["vc-91aa3fc0bb90daa0f80d","16ea1d5f982a25332d8effc3f252563f850d3b2ae3fe205c2967bfd4ef678919"],["vc-50544547329dfee9aa19","27ac6e24551006f74c142516ca180f11d6fed74127843fe3eee53dcfe1d8039b"]],"itsi/5.0":[["vc-73b968b9c273bc13add1","c8d702c816254a4609bca740d1cd74f72b2c8c9856687cd0ce9c6e71aaab4fed"],["vc-e1a8e7e244fd74f26043","4a5353bf762425ec6005252417687b66dc56c5e6a3591939813c286ab0e450af"],["vc-4d8cbbb00e1d22c5c1c5","eee9c083397343012ed061692c57f55c0a11411db9afd8efc50c39b0fe31a8b3"]],"itsi/5.0.1":[["vc-a1e2245c9ae5ef9e3fbe","48d5448a2a8f05b51a44d5b5a0d98395df3cdbbb65b81f18923c4b32db538e1f"],["vc-a4e30bc85f85d4a985ff","af1497f4dbe68e3646651d92fe469cf9b62423acc8deeca7a1466653631031d7"],["vc-d155b796729945cbd597","59bb3dfb20b8cc0a3ea86fed0f10b9c1a3c06b0db18d3acb45ca69e1df8f0b7d"]],"itsi/5.0.2":[["vc-a78fc9659ccb45909a9e","8719bdf9972f08dbe680bc1629aa0420ad75f2f8ebc4fbc8f8b64c9fa3881a94"],["vc-74b388a4461b5e5542de","b37e212dee89ce8d9e0866acf55bcd73eb97ea81b0f6b07724006d02a7193d19"]],"itsi/5.0.3":[["vc-24d584c4bed00adc5f8e","7e822b6009d43f43c4a07a835c4cc91fe36fab497a26c155115b147946e43c4a"],["vc-23633879dd01324c0f44","156e675a8438713c53f17a035cd62f76734d592920d479bf6f46ac77357a9b4b"],["vc-a13d2cdbacf62b12c711","155389baa05817346b2c22197fecf16170f6f81dabcc5e9f6ec19d9f8d138e74"],["vc-351f4657f83b8f1233e9","5e49703daea08b9717cfacf172d9b453cc279e6db8d76a8d20db4de2d61dcef8"]],"migration/breakingChanges":[["vc-ecd46be72125371bbc18","1faeb523db82032b3528a1c3cc154521630ae962a51163ec667529e91ded5ac5"],["vc-eb2fb59fec69e522b48f","fd7af155c45e8209448f0d412ba5b79e3feb430774cbb5676676741cfb1b952f"],["vc-6f53fd1f2b313e2874bf","6e559f832fefa2829d1e1abbceb129eb206473c4d6c2e487e0cce8a24f1dd90e"],["vc-986f34c104ebb2cb6161","0d2d79c867080ab28ab8df02f6720c4a210a5ddff62730018a889faa3d327a18"],["vc-d491ae2e0d1ff89901ee","6591107c27ae49f51065fd0fd66f7637ed17d67011503abb9781c45d5b3c8cee"]],"migration/steps":[["2c2c83213ad87f17b21fbe6d8889d3137b7f89ddbc1ad89e10da4fc72aaa0d25","01d6a9b6536ed612464666b38483e83e1775398c43056a4197af535e98c1f6b5"],["076867c9ec93ca435efff7f650f2853e60852847d3d94b2009e67457b01092b5","bb42e54d366b1f0270a5cf7aa6f4d8f7e8e78938f0b78387796d5040aa49e679"],["1185e11123b51267999ec2f9eb2650ccfc7bd51bcfe280b6c3911f0f23a1ecd0","3f43e17592de6a65b64ac3b13afb689a2302250f2264c375bea37729e5037ff1"],["465020d3a6f9f8ffe709caaf9a27b7d0c204b22d5b4b8025bf16d946938f6467","d485eaeba06f9fc616aa7445cb78eea1b9d57705131eac2a386acb8a3ebe52c2"],["81ad4f4f38af8cd2f23e99e1fc2585361b3bf182edd2039140dbe22733e3decf","05c439bd27cad289c903a7a27ff19f7ffbf7e16abfefe96c91ff8e8b3a5c03e3"],["feea7a3642a1edface18a4f0683f42b88db44c7a38abdece2edf1a2216ee6e81","03e63ad99b3ad5f5903a00d528b0a6f7e13619fcdcd57b6987e43c46b6999f88"],["bfeae5eea93e74e06ffb6b23db4c18758914e86309f2921743841ac89c3c218d","6adbbe9250bc00ea3f62a25ac918673d6d16717d8fb5c1692195a3bd4c8af5c5"],["219b8959f896bf8c471604ab2f90e0abb8a81af761077c6d9093d2bf4e7a7804","61a90358d0298934f7d96d73670d5c44b57b33fb53f7d69907e025ad5249ffde"],["d4843dcd9af3bdec592c96221c787f9bde1861dbe9afc9de323309babb009eaa","498747355a7ff56a4a5efa586793a6654b4dd07313d798d130fd1faa8eee8715"],["1e62d9dcb8ec17ed4c29cf7bdae6eef527c8ef54104cc5af5bc0fade362fd67c","ddc9536037568cd31472dcc0155c4ce9f2efea1d11bd8c79b662085177df1875"]],"observability/Apr 2026":[["vc-1cbd94718eb8a627fe90","c61a06353739ec10a79fb0e96d471594754b5bdd4100e152944d3cf76dc90dfa"]],"observability/Jan 2026":[["vc-91ff47b2c6713ebf05e1","1b6700bcbe46d2b1e78b3d6f6cb55dff7efd890bb74d2ffa3ef949881d5e2c1b"],["vc-f45285cf59b1240b677c","3a82a153227c79478788af806d16e6086f523abf97ca567cc5ec96cbd181b745"]],"observability/Jul 2026":[["vc-5f0c96bafcf86b035c74","a12569b0bbd39a9298f63ca591051033449afd1abdfa2ca56b1e0c7aef3e8811"],["vc-0dcde7ef6eb8a4dc9f67","5d6d09a1a1cc5cf4954d0ff163ac2971c0a9cb78435a1f83cdffd435a307f0ca"]],"observability/Mar 2025":[["vc-bf1f2355ec552bf0b2ea","59217877bab17f76b1d2a4a21980c340a74317ef22d3e7b201343c1f20d30212"]],"observability/Nov 2026":[["vc-95d4c37193d1672d3fe1","ec85866799822483a0d1344533f3cf61edda8734824ab8d0970f076ddd8c3f9d"],["vc-40787a8cb1b6648fc9fb","8ddb25ea2e98492a7e780ff8510d834316e50cf30cfefd4400e0ed093a6d6ca4"],["vc-0ee59f37ca415fe30989","4605369e684e65e9b70311c44f3e126dcab4dbc6d25ed67b3e4cd228c5c1785d"],["vc-02b20e72d09bd4c1e53a","4e09bfd2f41ee1544a40e6c40a0c7927955e04c93e96785f31c93149d72882d4"],["vc-66924c0c4d5a92f47a65","3fee4e9173614f91bdb5f139d2fb6a54843eb78a99dac1ea171600a7cee45d6e"]],"observability/Oct 2026":[["vc-e75af51828054c245ebb","39dcb3d3df88414979256a6963f9908f5f4d2db151a6b7ac3956740e8e47d94a"],["vc-6a73cd197beeae5364c0","82271bd4d4de4b874d34bc0b3f5148e63bcdbf051d017c028d6798db5b1a8e2e"],["vc-e3ad0e2b0c9e2f22ac0a","9d965c39702696f3691975383640a96b3664e8f38c95b1d2fb68cd1d07c59b18"],["vc-03e077986ea665a0b3b3","53a42029563978027b16ee7ba4d6e07bb4d61ce1f2f79bdea78c88b62024b312"],["vc-f2b4ec791f41c31a9894","2f421aef13de31e553028128ffdca09601c8b5a38a1f86cf2c6763b03ceca69d"],["vc-28ee648a00b1832946bb","e00a142d6815b16f688d06a3b348f88ec67575133e6fa9aaacfdf57289dbc2ee"],["vc-c797168bf17bcb43e26f","afab1d88dc7918f443c79f785b84ec71d4ac189d754e8fa2ca3cb43543e2c2b8"],["vc-f220ab8ccd0cd1cd809e","4e7c6aa18623651fe27f20150d0d591627c07886004e426f3c8fca7660e64a31"],["vc-c3bf0080a4498d3a2fbc","2191f02f886dc06e292b7144b6c33eb1ea7d2b86865db42b7f1f98bebe65fafc"],["vc-afbf1d9b8275f8d5a41d","ade79ba72fe24a97674b148d9a0225f0ac82b02ac1a08aa8312e7f03cb8d831d"],["vc-abf02e169d7d823c7c71","16ce3685419df9b7be8d1ceac444b236230a1ac557bb39cbb91ed8c6f1c55ff5"],["vc-3dcc8db460a6000878de","bb0c23715f5d01743a7eccdeba0aa616a19e9ab8a1d62a9df01bfa411d41ed82"],["vc-7e542525b0702a7d4e6f","7658f9aa74c148b725c0ad35683880bbcfc726f2f881ed43925ff74d9e61cc54"]],"observability/Sep 2025":[["vc-910a9d98bffb12c5d638","5895e422ca697f0eef4fd94e85d4243f1b8ab57fb63fa2ec8bfa5589fe290633"],["vc-cafb147261d93428ccd8","8d5ba475d719199ce39e8517d0daf3ce41a8fa1974de5bcdc94e67b0b5ffc87d"]],"observability/Sep 2026":[["vc-eec1b72f9c3132e8e98d","eb371aba931784b459879528971d1778df6cbe9f99e94ea2bfae1d8cd27ad9e6"],["vc-aa00b6f2a07aa3b4700d","e54ef6b1a0b78d4ea683bdbac06ba157f1d749f7a1b43d55efd1273ed8bbf245"],["vc-e90519243c432040746c","a83ba28e7f2aad13f57ba610eea4c7a3178ac8e3e2936ccef49bad93d4cc4bd2"],["vc-650d062283f4ce21f2b3","59ba6c34352aae9e9ed713092ab01bcb7597316e342a4710697d65f08d4464a4"],["vc-ba7636caa1691fbebead","8976805e421f040343efe16b5552f694c9a771cd451503883a32a76947080327"],["vc-bad1a3b70104353a8f92","c2bfeb41eea12b84d89903e3875a3b20288bd693770e200f87f09c49d678cf26"],["vc-d947f91e64c63097bd7d","14b263571908823b6614b64077ece52ca67f664655f0c4230cb5ae54f04eb523"],["vc-f102acbd2221184c2d50","7fbc6340a9ec460636aac2d4df7868c15261881fe47e099299424e34e6130d7d"],["vc-6e921b96a023aa93c6d6","4d6ff789d0eea164a268039b580b01daec71fa65b28f291d8129baea5e6f3145"],["vc-1167dbfa44ba49bd8a83","8af170e0b99ed4b8028d40447ac397e23e5fa9da11c2401f70603f6e5916c69a"],["vc-8b2eb232c2b8f9529082","214b9034eda7014073e9211ebca72b711c7d65cbc09842e2eb841bee0484829a"],["vc-7c03f14a5dfd3a642a02","8e0af337e45b44b3257935ff5415be68002b82e2793c7359847dc0dbab4e3079"],["vc-ddf34a375df5078cfef5","89ab5e8bcd6c63d94f971f18bd500183f170bd6aa36fbee43ff692256df0c71e"],["vc-8f96b33264e70171f2c3","62666dfcffc42d559baa596b82010660f0296668c465fad51df8d0a68f773b05"],["vc-22f8e60d0ced3c12aa49","e8f7e508bd7844454507131d4756bb40d36de8ecea96458490b94856d6556799"],["vc-6c4bed3b2aa84a8a83de","0931e49074293e7f3c601189fe8a8ce2c8446115d300f43d4d8a1b7af41ad3c9"],["vc-c0fc773dc285ae315599","e5c5548a87d4d5ab1af4215b40b5307cf9acf0401a59f62959ad6c1fddb1400e"],["vc-7660934ac852447bd1ae","bf1dae46ac38cef175af9ff265da1df5cd1781576e061598fa69ffaf852c757c"],["vc-4e6761941e728df88c5a","743ce9930376b57460988fe10207d69db9fae4d807dcecd727ee0f5c9f3d66c3"],["vc-c73883486d371e7317c9","f8c14dd63adb6daee992f1549a8cd012c0961aa754e3882a404411f5e8fd95d4"],["vc-93ac71c666e79425d73c","7a3a24e88321edba2618e0256b7a1b586f4575684c846bbb65af3a424ae70818"],["vc-1396d6406f84fded7176","c078adadacf69ea12fa1c6d743ef98462a01c7e65ad88b647e88c7bd182ac71b"],["vc-729d19919b93d6ea01a0","3340c70b9fa73aaeda80df2eeeee87364f8a374ee9b6e77f469be6158894dd5c"],["vc-5215410510debacdb82e","8c0de68c96ed59161716198ef09020718ad435d01e586b098718bd63f4a2c872"],["vc-884e7368249737213d5b","74b0364234d98b59694916e2988d0728626575a4c90a4136d091bc80a6d6c203"]]};
  const requirementRoles = {"vc-23633879dd01324c0f44":"mixed","vc-24d584c4bed00adc5f8e":"mixed","vc-4849d981ac2cec7c45b0":"kv-floor","vc-4fc59a3b691c1fb4539f":"edition","vc-808cd392c9a561c146a2":"managed-stack","vc-d70e2e2be8c9568e1cf9":"host"};
  function requirements(track,release,input) {
    const slots=requirementPins[track+'/'+release]||[];
    const rows=Array.isArray(input)?input:[];
    const n=Math.max(rows.length,slots.length,input!=null&&!Array.isArray(input)?1:0);
    return Array.from({length:n},(_,i)=>{
      const pin=slots[i],row=rows[i];
      try {
        if(pin && Array.isArray(row) && fingerprint(row,requirementPins,pin[1])===pin[1])
          return {id:pin[0],role:requirementRoles[pin[0]]||'',row};
      } catch {} // An incomplete or malformed tuple cannot supply advice.
      return {id:pin?.[0]||null,role:'unverified',row:null};
    });
  }
  // The November assessment was for a Splunk Cloud preview. Keep the
  // feature identity and its permitted context separate from host support.
  const scopedFeatures = {
    'itsi/5.0.3': [{id:'vc-6a5fa2cfce707bafe93f', platform:'cloud',
      notice:'The ITSI 5.0.3 KPI base-search preview is off by default. Splunk must enable it. Confirm rollout for your tenant.',
      hash:'32719aac57a42d2691fac6f731222c4f932addfb50d9940e182e5536979353a9'}]
  };
  function features(track,release,input,platform) {
    const slots=scopedFeatures[track+'/'+release];
    if (!slots) return {rows:input,changed:false,excluded:false};
    const rows=[];
    let changed=!Array.isArray(input) || input.length!==slots.length, excluded=false;
    for (const [i,pin] of slots.entries()) {
      const row=input?.[i];
      try {
        if (!Array.isArray(row)||fingerprint(row,scopedFeatures,pin.hash)!==pin.hash) {
          changed=true;
        } else if (pin.platform===platform) rows.push(row);
        else excluded=true;
      } catch { changed=true; }
    }
    return {rows:changed?[]:rows,changed,excluded,source:changed?null:input[0][5],notice:changed||excluded?null:slots.find(s=>s.notice)?.notice};
  }
  return {resolve,review,canon,requirements,features};
});

/* Local trial. Bind only the exact objects produced by the comparison engine.
   Forwarders and other consumers retain their existing separate evidence paths. */
(function(root){
  'use strict';
  const origins=new WeakMap();
  const selection=s=>JSON.stringify([s.product,s.platform,s.from,s.to,s.host||'']);
  const unbound=()=>({status:'unmapped',sources:[],originalDate:null,id:null,clearance:false});
  const labels={primary:'Primary source',supporting:'Supporting source','conflict-upgrade':'Conflicting upgrade table',
    'coverage-source':'Maintenance release source','coverage-related':'Related maintenance source'};
  function attach(data,state,track,release,original,record){
    origins.set(record,{data,selection:selection(state),track,release,original});
    return record;
  }
  function trace(record,current){
    const origin=origins.get(record);
    if(!current||!origin||selection(current)!==origin.selection)return unbound();
    const {data,track,release,original}=origin;
    if(current.product==='platform'?!!current.host:!data[current.platform]?.releases?.includes(current.host))return unbound();
    const resolved=root.VersionCompassTrace?.resolve(data,current,track,release,original,record);
    return resolved||unbound();
  }
  // Derive the public view before rendering. A failed lookup must withhold
  // the action and source as well as the date, including in compact responses.
  function withheld(record,technicalEvidence){
    return {milestone:record.milestone,component:record.component,held:true,technicalEvidence,
      domain:'Evidence review',changeType:'Withheld',actionLevel:'Review',
      action:'Keep this step on hold. Confirm the original release record and its sources before proceeding.'};
  }
  function present(record,state){
    const binding=trace(record,state);
    return binding.id?record:withheld(record,binding);
  }
  function enterpriseDependency(data,release,component){
    const seq=data.enterprise.releases,idx=seq.indexOf(release);
    if(idx<1||!data.enterprise.releasesData[release])return null;
    const state={product:'platform',platform:'enterprise',from:seq[idx-1],to:release};
    const match=root.VersionCompassComparison.create(data,state).selectedTechnicalChanges().filter(r=>r.component===component);
    if(match.length!==1)return null;
    const proof=trace(match[0],state);
    return proof.id?proof:null;
  }
  function structured(record,state){
    const technicalEvidence=trace(record,state);
    if(!technicalEvidence.id)return withheld(record,technicalEvidence);
    const out={...record,technicalEvidence};
    if(technicalEvidence.status!=='recorded')delete out.verified;
    if(out.displayName){out.componentKey=out.component;out.component=out.displayName;}
    return out;
  }
  function context(record,scope,claim,urls,action,state){
    const expected=state&&[state.product,state.platform,state.from+' → '+state.to,state.host?'Host '+state.host:''].filter(Boolean).join(' · ');
    const matching=state&&scope===expected&&claim===(record.displayName||record.component)+': '+record.implication&&
      record.action===action&&JSON.stringify(urls)===JSON.stringify([record.source,record.supportingSource].filter(Boolean));
    const evidence=matching?trace(record,state):unbound();
    const refs=evidence.sources;
    const generated=evidence.status==='generated';
    let note='';
    if(generated){
      note='This guidance combines earlier material. It needs a separate review.';
      if(evidence.originalDate)note+=' Original record dated '+evidence.originalDate+'.';
      if(refs.some(s=>s.role==='conflict-upgrade'))note+=' The upgrade table and KV Store guide disagree. Keep this step on hold.';
    }else if(!refs.length)note='The evidence for this exact change could not be matched. Keep this step on hold until the original guidance is confirmed.';
    if(refs.length)note='Milestone '+record.milestone+'.'+(note?' '+note:'');
    return {note,refs,verified:evidence.status==='recorded'?evidence.originalDate:null};
  }
  root.VersionCompassTechnical={attach,trace,structured,context,labels,present,enterpriseDependency};
})(window);

/* Shared, DOM-free comparison logic used by the page and WebMCP. */
(function () {
  "use strict";
  window.VersionCompassComparison = {
    create: function (data, state) {
  function isCore() { return state.product === "platform"; }
  function isMigration() { return isCore() && state.platform === "migration"; }
  function isObservability() { return state.product === "observability"; }
  function activeTrack() { return isCore() ? data[state.platform] : data.productTracks[state.product]; }
  function trackReleases() { return isMigration() ? data.enterprise.releases : activeTrack().releases; }
  function targetReleases() { return isMigration() ? data.cloud.releases : activeTrack().releases; }
  function hostReleases() { return data[state.platform].releases; }

  // Describe the exact item being displayed. A source can cover multiple
  // releases. The selected target, a URL and a document date cannot certify it.
  function citationScope(item,kind) {
    const product=state.product;
    const app=product==='es'||product==='itsi';
    const managed=app&&state.platform==='cloud';
    const release=item.release||(kind==='technicalChanges'&&app?item.milestone:null);
    const scope=release?(app?product.toUpperCase()+' ':'')+release:(item.milestone||'Selected route');
    const comparison=app&&release&&activeTrack().releasesData[release]?.comparisonOnly===true;
    const role=kind==='features'?'capability':kind==='technicalChanges'?'technical change':
      kind==='breakingChanges'?'potential impact':'readiness step';
    const detail=!item.source?'Evidence is missing for this '+role+'. Keep the step on hold.':
      comparison?'Comparison only. This entry cannot establish a supported upgrade target.':
      release?'Check the exact release and patch in the cited section. A document review does not verify this '+role+'.':
      'This planning check requires confirmation for the selected deployment.';
    const responsibility=managed&&kind!=='features'
      ?'Confirm ownership with Splunk before acting on managed components.':'';
    return {scope,release:release||null,role,clearance:false,managed,qualification:[
      scope+'.',detail,item.supportingSource?'Check both references for their respective conditions.':'',
      managed&&kind==='features'?'Confirm tenant rollout and entitlement separately.':responsibility
    ].filter(Boolean).join(' '),responsibility};
  }

  function releasesBetween() {
    if (isMigration()) return [];
    const releases = activeTrack().releases;
    return releases.slice(releases.indexOf(state.from) + 1, releases.indexOf(state.to) + 1);
  }

  function shortestPath(start, end, edges) {
    const queue = [[start]];
    const visited = new Set([start]);
    while (queue.length) {
      const path = queue.shift();
      const last = path[path.length - 1];
      if (last === end) return path;
      (edges[last] || []).forEach(function (next) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(path.concat(next));
        }
      });
    }
    return [];
  }

  function selectedPath() {
    if (isCore() && state.platform === "enterprise") return shortestPath(state.from, state.to, data.enterprise.edges);
    if (isMigration()) {
      const nodes = [{ label: "IN PLACE", title: "Enterprise " + state.from, position: "start" }];
      if (data.enterprise.releases.indexOf(state.from) < data.enterprise.releases.indexOf(data.migration.scmaMinimum)) {
        nodes.push({ label: "READINESS STEP", title: "Enterprise " + data.migration.scmaMinimum + "+", position: "step" });
      }
      nodes.push(
        { label: "ASSESS", title: "SCMA", position: "step" },
        { label: "PREPARE", title: "Apps · data · access", position: "step" },
        { label: "PROVE", title: "SAT + UAT", position: "step" },
        { label: "DESTINATION", title: "Cloud " + state.to, position: "target" }
      );
      return nodes;
    }
    return [state.from].concat(releasesBetween());
  }

  // A graph edge is a suggested transition. A version-specific table can only
  // address a transition to its own target, never every prior step.
  function enterpriseRoute(path=selectedPath()) {
    if (!isCore() || state.platform!=='enterprise') return null;
    const guide=state.to==='10.6'
      ? window.VersionCompassTechnical.enterpriseDependency(data,'10.6','KV Store source-version prerequisite')
        ?.sources.find(s=>s.role==='conflict-upgrade')?.url
      : data.enterprise.upgradeSources?.[state.to];
    const known=path.length>=2;
    const condition=routeCondition(path);
    const kind=!known?'missing':condition?'conflict':!guide?'candidate':path.length>2?'final-step':'target';
    const source=guide || (state.to==='10.6'?null:data.enterprise.upgradeSource);
    const scope={
      missing:'No supported upgrade path is recorded for this selection. Confirm the route with Splunk.',
      candidate:!source?'Candidate route only. Keep this step on hold until you confirm the target guide.':
        'Candidate route only. The linked guide is for a different target. Confirm every step against the instructions for its target version.',
      conflict:condition?.detail,
      'final-step':'The target guide covers only the final step. Check each earlier transition against its own upgrade guide.',
      target:'Check the starting release in the target upgrade table. Verify exact builds, app compatibility and deployment order.'
    }[kind];
    return {kind,source,scope,role:known&&guide?'route':'context',clearance:false};
  }
  function checkedRequirements(track,release,rows) {
    return window.VersionCompassTrace.requirements(track,release,rows);
  }
  function unverifiedRequirement(release,breaking=true) {
    return {title:'Verify a changed requirement',level:'Blocker',source:null,release,breaking,
      detail:'This check is missing or has changed since the recorded review. Stop and confirm the requirement with Splunk before proceeding.'};
  }
  function requirementDetail(row,role) {
    if(role==='managed-stack')
      return 'The 10.8 notes describe a milestone. The recorded Service Details row lists Cloud 10.7, ES 8.7 and ITSI 5.0. It cannot establish the current stack. Confirm the specific versions, feature, entitlement and region. For Azure federation, confirm both endpoint versions, direction and mode. The 10.8 regional table lists only standard mode for Azure, while the release notes also describe transparent Cloud-to-Cloud searches.';
    if(role==='kv-floor')
      return 'The general table shows a direct 10.0.x to 10.6.x step. The recorded KV Store guidance calls for Enterprise 10.2 or higher first. The scope conflict remains unresolved. If you start at 10.0 or lower and use KV Store, stop and confirm the bridge and KV Store 7.0+ requirement with Splunk.';
    return row[1];
  }

  // Keep the published graph intact. A more specific prerequisite can hold
  // a route even if its shortest path has a valid edge in the general guide.
  function routeCondition(path = selectedPath()) {
    if (!isCore()) return null;
    if (isMigration() || state.platform === 'cloud') {
      const target=data.cloud.releasesData[state.to];
      const stack=checkedRequirements('cloud',state.to,target.requirements).find(r=>r.role==='managed-stack');
      return {
      id:'managed-milestone', status:'confirm_tenant',
      title:'Check the managed release with Splunk',
      detail:'Cloud '+state.to+' is a published planning milestone. Confirm rollout, eligibility and exact app versions for your stack with Splunk.',
      source:target.source,
      ...(stack?{supportingSource:stack.row[3],qualification:requirementDetail(stack.row,stack.role)}:{})
      };
    }
    if (state.platform !== 'enterprise' || state.to !== '10.6' || path.length < 2) return null;
    const origin = data.enterprise.releases.indexOf(path.at(-2));
    if (origin < 0 || origin > data.enterprise.releases.indexOf('10.0')) return null;
    const instruction=window.VersionCompassTechnical.enterpriseDependency(data,'10.6','KV Store source-version prerequisite');
    if(!instruction)return {id:'kv-store-bridge',status:'hold_for_verification',
      title:'Check KV Store before using this route',source:null,
      detail:'Keep this step on hold. Confirm the KV Store prerequisites, intermediate release and exact builds with Splunk.'};
    return {
      id:'kv-store-bridge', status:'hold_for_verification',
      title:'Check KV Store before using this route',
      detail:'The general upgrade table and KV Store instructions differ. If you use KV Store, stop before the final step. Confirm the recorded Enterprise 10.2 or higher bridge and KV Store 7.0+ prerequisite with Splunk before proceeding.',
      source:instruction.sources.find(s=>s.role==='primary')?.url||null
    };
  }

  // Keep the 8.7 edition disagreement with the historical feature and the
  // readiness check, even when the selected target is a later ES release.
  function editionScope(release, row, role) {
    if (state.product !== 'es' || release !== '8.7') return row;
    const feature = row.title === 'Connector and Automation Builder agents';
    if (!feature && role !== 'edition') return row;
    const scope = 'The recorded 8.7 table entry describes Connector Builder for Essentials and Premier on Cloud only with paired SOAR. The 8.7.1 release notes list Premier and describe activation for all eligible users. Essentials access is disputed. ' +
      (state.platform === 'cloud' ? 'Confirm edition, pairing and tenant access with Splunk.' : 'This does not establish access on self-managed Enterprise.');
    return {...row, ...(feature ? {outcome:'Check Connector Builder eligibility'} : {}),
      detail:scope + (feature ? ' Automation Builder is listed for both editions.' :
        ' AI SOC Analyst requires Splunk enablement. Automation Builder, Enterprise Security on MCP and Detection Builder are listed for both editions.'),
      supportingSource:'https://help.splunk.com/en/splunk-enterprise-security-8/administer/8.7/ai-assistant-in-security-and-agentic-capabilities/agentic-ai-offerings-in-splunk-enterprise-security'};
  }

  function releaseFeatures(release) {
    const track=activeTrack(),rows=track.releasesData[release].features;
    return window.VersionCompassTrace.features(isCore()?state.platform:state.product,release,rows,state.platform);
  }

  function featureLimitSource() {
    if(isMigration())return null;
    const groups=releasesBetween().map(releaseFeatures);
    if(groups.some(group=>group.changed))return null;
    return groups.find(group=>group.excluded||group.notice)?.source||null;
  }

  function featureLimit() {
    if(isMigration())return '';
    const groups=releasesBetween().map(releaseFeatures);
    if(groups.some(group=>group.changed))
      return 'A capability record changed. Confirm its release and deployment before using it.';
    if(groups.some(group=>group.excluded))
      return 'The ITSI 5.0.3 Service Discovery preview was assessed for Splunk Cloud. Enterprise availability remains unconfirmed.';
    return groups.find(group=>group.notice)?.notice||'';
  }

  function selectedFeatures() {
    if (isMigration()) {
      const operatingBenefits = data.migration.operatingBenefits.map(function (feature) {
        return { title: feature[0], category: feature[1], outcome: feature[2], detail: feature[3], milestone: feature[4], source: feature[5] };
      });
      const managed=routeCondition();
      const targetHighlights = data.cloud.releasesData[state.to].features.map(function (feature) {
        return { title: feature[0], category: feature[1], outcome: feature[2], detail: feature[3] + " " + managed.detail, ...(managed.supportingSource?{supportingSource:managed.supportingSource}:{}), milestone: "Cloud " + state.to + " published planning milestone", source: data.cloud.releasesData[state.to].source };
      });
      return operatingBenefits.concat(targetHighlights);
    }
    const track = activeTrack();
    return releasesBetween().flatMap(function (release) {
      return releaseFeatures(release).rows.map(function (feature) {
        return editionScope(release, { title: feature[0], category: feature[1], outcome: feature[2], detail: feature[3], release: release, milestone: feature[4], source: feature[5] || track.releasesData[release].source });
      });
    });
  }

  function selectedTechnicalChanges() {
    if (isMigration()) {
      const migrationChanges = (data.migration.technicalChanges || []).map(function (item) {
        return window.VersionCompassTechnical.attach(data,state,"migration",null,item,Object.assign({ milestone: "Enterprise → Cloud" }, item));
      });
      const destinationIndex = data.cloud.releases.indexOf(state.to);
      const destinationChanges = data.cloud.releases.slice(0, destinationIndex + 1).flatMap(function (release) {
        return (data.cloud.releasesData[release].technicalChanges || []).map(function (item) {
          return window.VersionCompassTechnical.attach(data,state,"cloud",release,item,Object.assign({ milestone: "Cloud " + release }, item));
        });
      });
      return migrationChanges.concat(destinationChanges);
    }
    const track = activeTrack();
    return releasesBetween().flatMap(function (release) {
      return (track.releasesData[release].technicalChanges || []).map(function (item) {
        const prefix = isCore() ? (state.platform === "cloud" ? "Cloud " : "Enterprise ") : "";
        const {cloudAction, cloudImplication, ...record} = item;
        if(isCore() && state.platform==='enterprise' && release==='10.6' && item.component==='KV Store source-version prerequisite'){
          record.to='Recorded conflict. The KV Store guide requires Enterprise 10.2 or higher first when starting at 10.0 or lower.';
          record.action='If you use KV Store and start at 10.0 or lower, stop before the 10.6 step. Confirm the bridge, KV Store 7.0+ and exact builds with Splunk.';
        }
        // Preserve the stable legacy component key and its dated evidence.
        if (track.coverageUpdate && item.component==='Enterprise 10.6 current maintenance release')
          record.coverageUpdate=track.coverageUpdate;
        if (state.platform === "cloud" && cloudImplication) record.implication = cloudImplication;
        if (state.platform === "cloud" && cloudAction) record.action = cloudAction;
        return window.VersionCompassTechnical.attach(data,state,isCore()?state.platform:state.product,release,item,Object.assign({ milestone: prefix + release }, record));
      });
    });
  }

  // Historical usage must still apply if the health presenter is unavailable.
  function pairingWithdrawn(scope,part,references,reasons) {
    return reasons?.includes('Advice withdrawn pending correction') || references.some(url=>{
      const records=window.VersionCompassSources;
      const uses=records?.health?.entries?.[url]?.usage;
      return Array.isArray(uses)&&uses.some(u=>u?.scope===scope&&u.label===part&&
        (u.finding==='obsolete'||records.sources?.find?.(r=>r?.url===url)?.outdatedAsOf));
    });
  }

  function secondaryWithdrawal(scope,part,url) {
    // A mixed note cites a different deployment. Its verdict cannot confer
    // clearance or change the result of the selected pairing.
    let reasons;
    try {
      const value=window.VersionCompassHealth?.decision?.(scope,part,[url],Date.now());
      if (Array.isArray(value)) reasons=value;
    } catch {} // Fall back to recorded findings for this use.
    return pairingWithdrawn(scope,part,[url],reasons);
  }

  function compatibilityAssessment() {
    const answer=recordedCompatibility();
    if (!answer || !['es','itsi'].includes(state.product)) return answer;
    const part=state.platform==='cloud'?'Managed Cloud versions':'Customer-managed pairing';
    const references=[answer.source];
    if (answer.matrix) references.push(answer.matrix.source);
    const health=window.VersionCompassHealth;
    const scope='release-guide.'+state.product;
    const now=Date.now();
    let reasons;
    try{
      const value=health?.decision?.(scope,part,references,now);
      if(Array.isArray(value)&&value.every(r=>typeof r==='string'&&r))reasons=value;
    }catch{} // A missing verdict can never satisfy the positive branch below.
    // An empty decision list can mean there was no matching evidence at all.
    // Bind a positive result to the same current register and deployment as
    // the selected source. Never inherit a sibling product's approval.
    const withdrawn=pairingWithdrawn(scope,part,references,reasons);
    if (!withdrawn && Array.isArray(reasons) && !reasons.length) {
      if (answer.status!=='ok') return answer;
      const url=answer.matrix?.source||answer.source;
      const store=window.VersionCompassSources;
      const entry=store?.health?.entries?.[url];
      const row=store?.sources?.find(r=>r.url===url);
      let evidence;
      try{evidence=health.describe?.(url,now);}catch{}
      if (row?.usage==='In use' && !row.outdatedAsOf && evidence?.coverage==='assigned' &&
          evidence.url===url && Array.isArray(entry?.usage) && evidence.usage===entry.usage) {
        const uses=entry.usage.filter(u=>u.scope===scope && u.label===part);
        if (uses.length && uses.every(u=>{
          const a=u.approved;
          if (u.family!==scope || u.risk!=='decision' || !u.section?.trim() || u.note || u.finding ||
              !a || !(now>=Date.parse(a.at) && Number.isFinite(a.expires) && now<a.expires)) return false;
          // The only registered alternatives cover archive identity. A
          // matching section name alone cannot establish a host pairing.
          return !u.broken && a.alternative===false && a.url===url && a.section===u.section;
        })) return answer;
      }
    }
    const active=answer.status==='ok'||answer.actionUrl;
    if (!active && !withdrawn) return {...answer,detail:answer.detail+' Confirm the current evidence before acting.'};
    if (answer.matrix && !withdrawn) return {...answer,status:'warning',icon:'!',title:'Pairing needs verification'};
    return {status:'warning',icon:'!',title:withdrawn?'Pairing guidance withdrawn':'Pairing needs verification',
      detail:(withdrawn?'Earlier advice has been withdrawn. ':'The recorded pairing alone cannot establish a current upgrade path. ')+
        'Confirm the exact versions and deployment with Splunk before scheduling a change.',source:withdrawn&&answer.matrix?answer.matrix.source:answer.source};
  }
  function recordedCompatibility() {
    if (isCore()) return null;
    const track = activeTrack();
    if (isObservability()) {
      const selectedPlatform = state.platform === "cloud" ? "Splunk Cloud Platform " : "Splunk Enterprise ";
      return {
        status: "info", icon: "i",
        title: "Check platform requirements for each integration",
        detail: "These are service milestones. Check platform requirements separately for each integration and the selected host, " + selectedPlatform + state.host + ". Confirm the versions used by Log Observer Connect, Related Content and Unified Identity where applicable.",
        source: track.releaseOverview
      };
    }

    if (track.releasesData[state.to]?.comparisonOnly) {
      const managed = state.platform === "cloud";
      return {
        status: "warning", icon: "!", title: "Release comparison only",
        detail: managed
          ? "Confirm the exact managed pairing, stack availability, and rollout with Splunk."
          : "Verify the exact ES and Splunk Enterprise maintenance releases, host pairing, and supported upgrade sequence before scheduling a change.",
        source: managed ? track.cloudServiceSource : track.compatibilitySource
      };
    }

    if (state.platform === "cloud") {
      const cloudCurrent = track.cloudCurrent;
      const targetIndex = track.releases.indexOf(state.to);
      const currentIndex = track.releases.indexOf(cloudCurrent.product);
      // A line in the service table cannot clear a different or more
      // specific managed stack, even when the app version matches.
      if (state.host === cloudCurrent.platform && state.to === cloudCurrent.product) {
        return {
          status: "ok", icon: "✓", title: "Current managed pairing is documented",
          detail: "The Cloud service description lists Splunk Cloud Platform " + cloudCurrent.platform + " with " + track.label + " " + cloudCurrent.product + ". Splunk schedules compatible premium-app service updates.",
          source: track.cloudServiceSource
        };
      }
      if (targetIndex > currentIndex) {
        return {
          status: "warning", icon: "!", title: "Confirm target availability with Splunk",
          detail: "The recorded Cloud service description lists platform " + cloudCurrent.platform + " and " + track.label + " " + cloudCurrent.product + ". The selected " + state.to + " line may be published but not yet the managed Cloud pairing for every stack, region, or maintenance schedule.",
          source: track.cloudServiceSource
        };
      }
      return {
        status: "warning", icon: "!", title: "Managed pairing unconfirmed",
        detail: "The recorded service table lists Cloud " + cloudCurrent.platform + " with " + track.label + " " + cloudCurrent.product + ". That row does not establish the selected pairing. Confirm the exact managed versions, region and rollout with Splunk.",
        source: track.cloudServiceSource
      };
    }

    return enterprisePairing(track);
  }

  // The matrix names both labels and explicit wildcards. Keep the original
  // spelling. A selector for a line cannot endorse all its maintenance builds.
  function enterprisePairing(track) {
    const {host,to,product}=state;
    const app=product==='es'?'ES':'ITSI';
    const source=track.compatibilitySource;
    const row=track.enterpriseRows?.[host];
    const warning=(title,detail,context,ref=source)=>({
      status:'warning',icon:'!',title,detail,source:ref,
      ...(context?{matrix:context}:{})
    });
    if (!row || !Array.isArray(row.entries) || ![host+'.x',host+'.0'].includes(row.row)) {
      return warning('Host row needs review','No matching Enterprise '+host+' row is available in this guide. Confirm the exact host and app versions with Splunk.');
    }
    const family=to.split('.').slice(0,2).join('.');
    const entries=row.entries.filter(v=>v.split('.').slice(0,2).join('.')===family);
    const terms=entries.map(v=>row.requires?.[v]?v+' with '+row.requires[v]:v);
    const label='The Enterprise '+row.row+' row ';
    const qualification=terms.length?label+'lists '+app+' '+terms.join(', ')+'.':label+'does not list '+app+' '+to+'.';
    const format=!entries.length?'unlisted':
      entries.includes(to)?'label':entries.includes(family+'.x')?'range':
      to===family?'specific-patches':'patch-unconfirmed';
    const context={host:row.row,entries,format,statement:qualification,source};
    const policy=track.enterprisePatchChecks?.[host];
    const requirement=track.hostRequirements?.enterprise?.[host];
    const applies=requirement?.releases.includes(to);
    if (policy?.byTarget[to]) {
      const migration=applies?' '+requirement.detail:'';
      return warning(policy.title,policy.byTarget[to]+' '+policy.detail+migration,context,policy.source);
    }
    if (applies) {
      return warning(requirement.title,requirement.detail,context,requirement.source);
    }
    if (!entries.length) {
      return warning('Pairing absent from this row',qualification+' Confirm the exact versions with Splunk. This omission alone cannot establish an incompatibility.',context);
    }
    if (format==='patch-unconfirmed') {
      return warning('Confirm the exact '+app+' '+to+' pairing',qualification+' It gives no explicit '+family+'.x range. Confirm '+to+' separately before planning a change.',context);
    }
    if (format==='specific-patches' || entries.some(v=>row.requires?.[v])) {
      const literal=entries.includes('8.0.40')?' The source prints 8.0.40. Confirm the intended build with Splunk.':'';
      return warning('Check the listed '+app+' versions',qualification+literal+' Match the installed versions and prerequisites before proceeding.',context);
    }
    if (!track.compatibility?.enterprise?.[to]?.includes(host) || row.row!==host+'.x') {
      return warning('Check the exact Enterprise build',qualification+' This does not establish the requested pairing.',context);
    }
    return {status:'ok',icon:'✓',title:'Version listed in the matrix',source,matrix:context,
      detail:qualification+(format==='label'?' This label alone does not establish a patch range.':'')+
        ' Confirm both installed builds and the upgrade sequence.'};
  }

  function selectedRequirements() {
    if (isMigration()) {
      const requirements = checkedRequirements('migration','steps',data.migration.steps).map(function ({row:requirement}) {
        if (!requirement) return {...unverifiedRequirement('Migration',false),milestone:'Migration readiness'};
        return { title: requirement[0], detail: requirement[1], level: requirement[2], milestone: requirement[3], source: requirement[4], breaking: false };
      });
      const sourceIndex = data.enterprise.releases.indexOf(state.from);
      const scmaIndex = data.enterprise.releases.indexOf(data.migration.scmaMinimum);
      if (sourceIndex < scmaIndex) {
        const path = shortestPath(state.from, data.migration.scmaMinimum, data.enterprise.edges).join(" → ");
        requirements.unshift({
          title: "Upgrade the source before using current SCMA",
          detail: "SCMA 5.4.11 lists Splunk Enterprise 9.1 and later as compatible. For " + state.from + ", " + (path ? "check the candidate sequence " + path + " against each target upgrade guide." : "confirm a route with Splunk.") + " SCMA compatibility alone cannot confirm the upgrade path. Splunk also recommends using the latest practical on-premises version for a smoother migration.",
          level: "Blocker", milestone: "Source readiness", source: data.migration.sources.scma, breaking: false
        });
      } else if (state.from !== data.enterprise.latest) {
        requirements.unshift({
          title: "Decide whether to modernize the source first",
          detail: "Splunk recommends using the latest practical on-premises version for a faster, easier migration. Balance that guidance against your change windows, migration motion, and target cutover plan.",
          level: "Decision", milestone: "Source readiness", source: data.migration.sources.prepare, breaking: false
        });
      }
      return requirements;
    }

    const track = activeTrack();
    const dependencies = new Map();
    const requirements = releasesBetween().flatMap(function (release) {
      return checkedRequirements(isCore()?state.platform:state.product,release,track.releasesData[release].requirements)
      .filter(function ({row:requirement,role}) {
        if (!requirement) return true;
        const [, , , , , platform, host] = requirement;
        if (state.platform === "enterprise" && release === state.to && track.enterprisePatchChecks?.[state.host]?.byTarget[state.to] &&
            requirement[3] === track.compatibilitySource && role === "host") return false;
        return (!platform || platform === state.platform) && (!host || (Array.isArray(host) ? host.includes(state.host) : host === state.host));
      }).map(function ({row:requirement,role,id}) {
        if (!requirement) return unverifiedRequirement(release);
        if (id==='vc-a13d2cdbacf62b12c711') {
          return {title:'Confirm which Service Discovery issues apply', release, level:'Validate', breaking:false,
            detail:'The recorded notes differ on the scope of ITSI-46607 and ITSI-46608. Check the 5.0 and 5.0.3 entries for your exact deployment before applying either issue. '+
              (state.platform==='cloud'?'If affected, check for missing Content Pack context after a catalog HTTP 503 and missing metadata when the search window contains no indexed data.':'The Cloud reports alone cannot establish an impact on Enterprise.'),
            source:requirement[3]};
        }
        if(id==='vc-351f4657f83b8f1233e9' && state.platform!=='cloud') {
          return {title:'Verify Service Discovery for Enterprise', release, level:'Validate', breaking:false,
            detail:'The Cloud preview does not establish Enterprise availability. Confirm support for the exact ITSI build before planning KPI base searches.',
            source:requirement[3]};
        }
        // This separate blocker quotes the same prerequisite as the technical
        // record. Keep the blocker even when its citation can no longer be used.
        if (isCore() && state.platform==='enterprise' && release==='10.6' &&
            role==='kv-floor') {
          const proof=window.VersionCompassTechnical.enterpriseDependency(data,release,'KV Store source-version prerequisite');
          if (!proof?.sources.some(s=>s.role==='primary' && s.url===requirement[3]))
            return {title:requirement[0],level:'Blocker',release,source:null,breaking:true,
              detail:'Keep this step on hold. The scope conflict remains unresolved. Confirm the KV Store prerequisite and intermediate release with Splunk.'};
        }
        const answer=editionScope(release, { title: requirement[0], detail: requirementDetail(requirement,role), level: requirement[2], source: requirement[3], breaking: Boolean(requirement[4]), release: release },role);
        if (role==='host'||role==='mixed') dependencies.set(answer,role);
        return answer;
      });
    });
    for(const release of releasesBetween()){
      if(releaseFeatures(release).changed)
        requirements.push({title:'Verify a changed capability',detail:featureLimit(),release,level:'Blocker',source:null,breaking:true});
    }
    const policy = state.platform === "enterprise" ? track.enterprisePatchChecks?.[state.host] : undefined;
    if (policy?.byTarget[state.to]) {
      requirements.push({ title: "Check the KV Store migration state", detail: policy.engineCheck, level: "Required",
        source: policy.engineSource, release: state.to, breaking: false });
    }
    const assessment = compatibilityAssessment();
    if (['es','itsi'].includes(state.product)) {
      // Historical release notes can embed a second deployment's matrix,
      // including the mixed ITSI package note citing Splunkbase. Keep the
      // blocker, release and source, without repeating withdrawn advice.
      const stopped = assessment?.title === 'Pairing guidance withdrawn';
      const scope = 'release-guide.' + state.product;
      const mixed = item => dependencies.get(item)==='mixed';
      const secondary = requirements.some(mixed) && (state.platform === 'enterprise'
        ? secondaryWithdrawal(scope,'Managed Cloud versions',track.cloudServiceSource)
        : secondaryWithdrawal(scope,'Customer-managed pairing',track.compatibilitySource));
      for (const item of requirements) {
        if ((stopped && dependencies.has(item)) || (secondary && mixed(item))) {
          item.detail = 'Earlier pairing guidance has been withdrawn. Stop and confirm the exact app and host builds with Splunk. ' +
            (mixed(item) ? 'Verify the package, KV Store mode and managed stack separately.' : 'Verify the upgrade sequence and KV Store state before proceeding.');
        }
      }
    }
    if (assessment && assessment.status === "warning") {
      requirements.unshift({
        title: assessment.title, detail: assessment.detail,
        level: state.platform === "enterprise" ? "Blocker" : "Validate",
        milestone: state.platform === "enterprise" ? "Platform prerequisite" : "Cloud availability",
        source: assessment.source, breaking: state.platform === "enterprise"
      });
    }
    return requirements;
  }

  function selectedBreakingChanges() {
    if (isMigration()) {
      const migrationChanges = checkedRequirements('migration','breakingChanges',data.migration.breakingChanges).map(function ({row:item}) {
        if (!item) return {...unverifiedRequirement('Migration'),milestone:'Migration'};
        return { title: item[0], detail: item[1], level: item[2], milestone: item[3], source: item[4], breaking: true };
      });
      const destinationChanges = checkedRequirements('cloud',state.to,data.cloud.releasesData[state.to].requirements).filter(function ({row:item}) {
        return !item || Boolean(item[4]);
      }).map(function ({row:item,role}) {
        if (!item) return {...unverifiedRequirement(state.to),milestone:'Cloud '+state.to};
        return { title: item[0], detail: requirementDetail(item,role), level: item[2], milestone: "Cloud " + state.to, source: item[3], breaking: true };
      });
      return migrationChanges.concat(destinationChanges);
    }
    const risks = selectedRequirements().filter(function (item) { return item.breaking; });
    if (!isObservability() || !releasesBetween().includes('Nov 2026')) return risks;

    // Project the reviewed technical row into risk summaries only on routes
    // crossing its milestone. A missing or changed row must not imply safety.
    const component = 'Collector 0.165.1 TA runner removal';
    const rows = selectedTechnicalChanges().filter(item =>
      item.milestone === 'Nov 2026' && item.component === component);
    const proof = rows.length === 1 && window.VersionCompassTechnical.trace(rows[0], state);
    const verified = proof?.id === 'technical-428704771ce345c09394aa463bee7db504f335002fd8950f32a115c58eda20eb';
    const common = { milestone: 'Nov 2026', level: 'Required', breaking: true, technicalComponent: component };
    risks.unshift(verified ? {
      ...common, title: component, source: rows[0].source,
      detail: 'Collector 0.165.1 removes experimental TA runner components. Check your configuration for affected inputs, providers and exporters before upgrading.'
    } : {
      ...common, held: true, title: 'Confirm the November Collector change',
      detail: 'The Collector evidence needs review. Keep the change on hold until you verify the version and affected configuration.'
    });
    return risks;
  }

  function baselineReadiness() {
    if (isCore()) {
      const targetSource = data[state.platform].releasesData[state.to].source;
      const operationalSource = state.platform === "cloud" ? data.migration.sources.overview : targetSource;
      return state.platform === "enterprise" ? [
        { title: "Confirm every app and add-on against the target", detail: "Check Splunk premium-product compatibility and each Splunkbase or private app before the change. Delay the upgrade when a required app does not support the target release.", level: "Test", milestone: "Before the upgrade", source: targetSource },
        { title: "Back up and rehearse recovery", detail: "Complete the backups called out by Splunk, including KV Store where applicable, and use your tested recovery plan. Splunk does not support rolling an Enterprise installation back to an earlier release.", level: "Plan", milestone: "Before the upgrade", source: targetSource }
      ] : [
        { title: "Review the release communication", detail: "Confirm the expected maintenance impact, notify users where needed, complete prescribed prechecks, and check app and forwarder compatibility.", level: "Plan", milestone: "Before the release", source: operationalSource },
        { title: "Validate critical work after the release", detail: "Confirm reports, alerts, dashboards, integrations, and data hygiene after the managed upgrade reaches your environment.", level: "Validate", milestone: "After the release", source: operationalSource }
      ];
    }
    const track = activeTrack();
    if (isObservability()) {
      return [
        { title: "Inventory collectors and instrumentation", detail: "Record the deployed Splunk OpenTelemetry Collector, Kubernetes chart, and language or RUM agent versions and owners. SaaS capability and telemetry availability are separate release surfaces.", level: "First", milestone: "Discovery", source: track.collectorSource },
        { title: "Confirm realm, entitlement, and release stage", detail: "Validate whether each planned capability is generally available, preview, or controlled availability in the organization's realm before writing it into a delivery plan.", level: "Validate", milestone: "Availability", source: track.releaseOverview },
        { title: "Canary telemetry changes", detail: "Rehearse collector, receiver, exporter, and instrumentation changes against representative services; compare signal volume, dimensions, routing, and alert behavior before broad rollout.", level: "Test", milestone: "Before rollout", source: track.collectorSource }
      ];
    }
    const isSecurity = state.product === "es";
    if ((isSecurity || state.product === "itsi") && state.platform === "cloud") {
      const managed={ title: "Confirm managed upgrade readiness", detail: "Confirm rollout, backup, recovery and maintenance timing with Splunk for the selected stack.", level: "Plan", milestone: "Before the upgrade", source: track.cloudServiceSource };
      const target=track.releasesData[state.to].source;
      const discovery={level:"Review",milestone:"Discovery"};
      if(isSecurity)return [managed,{...discovery,title:"Review the ES release notes",detail:"Check feature access, integrations and known issues for each release on this route.",source:target}];
      // A line-level ITSI 5.0 dependency table cannot support a 4.x claim.
      // An older matrix-only milestone is not a Cloud release-notes source.
      if(!target||target===track.compatibilitySource)return [managed,{...discovery,
        title:"Request the ITSI "+state.to+" Cloud release notes",
        detail:"This guide lacks the release notes for that target. The service description gives managed context only. Ask Splunk to confirm the exact version, dependencies and rollout.",source:track.cloudServiceSource}];
      const family=/^5\.0(?:\.|$)/.test(state.to);
      return [managed,{...discovery,title:"Check ITSI dependencies and access with Splunk",
        detail:"Review related apps, integrations and known issues for ITSI "+state.to+". Confirm the exact patch and tenant rollout separately.",
        source:family?track.relatedAppsSource:target,...(family?{supportingSource:target}:{})}];
    }
    return [
      { title: "Run the product readiness checks", detail: "Review every intermediate release note, known issue, app dependency, integration, and product-provided readiness check for the selected route.", level: "First", milestone: "Discovery", source: track.releasesData[state.to].source },
      { title: isSecurity ? "Back up search-head and KV Store state" : "Create and validate a full ITSI backup", detail: isSecurity ? "Protect Enterprise Security configuration, KV Store collections, and required investigation history, then document the supported restoration path." : "Include dependent macros, searches, thresholds, services, entities, and external dependencies required by the documented backup workflow.", level: "Plan", milestone: "Before the upgrade", source: track.releasesData[state.to].source },
      { title: "Test the supported platform and maintenance pairing", detail: "Use the exact product patch, Splunk platform maintenance release, and related-app set intended for production; the compatibility matrix is more specific than the major/minor labels in this explorer.", level: "Test", milestone: "Compatibility", source: track.compatibilitySource }
    ];
  }

  function selectedReadinessItems() {
    const releaseItems = selectedRequirements().filter(function (item) { return !item.breaking; });
    if (isMigration()) return [{...routeCondition(),level:'Validate',milestone:'Destination readiness',breaking:false},...releaseItems];
    return baselineReadiness().concat(releaseItems);
  }

      return { isCore, isMigration, isObservability, activeTrack, trackReleases, targetReleases, hostReleases, releasesBetween, shortestPath, selectedPath, enterpriseRoute, routeCondition, featureLimit, featureLimitSource, selectedFeatures, selectedTechnicalChanges, compatibilityAssessment, selectedRequirements, selectedBreakingChanges, baselineReadiness, selectedReadinessItems, citationScope };
    }
  };
}());
