// Demo rows shown with a "demo" tag until real players push them off the board.
const NAMES=['Mochi醬','柴柴隊長','PuddingPaws','たこやき丸','김치볶음밥','布丁狗狗','CorgiKing','ぽちたま','초코푸들','阿福吃不停','BiscuitBoy','豆花妹','NuggetNinja','ぷりん姫','뭉치뭉치','WaffleWoof','小籠包包','KikiChomp','みかん犬','떡볶이왕','芋圓咪咪','BaconBuddy','おにぎり','호두과자','珍奶狗','SnackAttack','もちもち','콩떡이','滷肉飯飯','PawsomeOne','わんこそば','붕어빵','鹹酥雞','TacoTerrier','ちくわ','감자칩','雞排公主','MeatballMax','さくらもち','멍멍이','鳳梨酥','CookieCrumb','どら焼き','꿀떡','地瓜球','HungryHusky','たまごやき','초코칩','肉鬆麵包','PeachPup','いちご大福','바삭바삭','奶茶小姐','JerkyJoe','かりんとう','양념치킨','牛肉麵','ChewyChloe','せんべい','고구마','米血糕','BoneAppetit','ラムネ','호떡','炸蝦天婦羅','FluffyFang','あんぱん','김밥천국','蔥抓餅','SausageSam','マカロン','순대','紅豆餅','Kibbles','ゆずポン','찹쌀떡','花生糖','DoggoDash','きなこ','치즈볼','烤玉米','PopcornPom','わらびもち','붕붕','車輪餅','YummyYorkie','カステラ','약과','綠豆糕','TreatTornado','ぜんざい','꼬북칩','麻糬寶寶','SnoutSnack','だんご','바나나우유','芝麻球','LuckyLab'];
const C=['TW','TW','TW','TW','JP','KR','US','HK','SG','MY','TH','PH','VN','JP','KR','TW','GB','CA','AU','DE','FR','ID','TW','JP','US','KR','NZ','IT','ES','BR','MX','IN','NL','SE','TW','JP'];
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
module.exports=function demoRows(){
  const out=[],now=Date.now();
  for(const [mode,top,low,seed] of [['endless',42000,900,7],['timed',26000,600,11]]){
    const R=rng(seed);
    for(let i=0;i<100;i++){
      const k=i/99,score=Math.round((top*Math.pow(low/top,k))*(0.97+R()*0.06)/10)*10;
      const secs=mode==='timed'?120:Math.round(40+score/(140+R()*90));
      out.push({mode,name:NAMES[(i*37+(seed===7?0:13))%NAMES.length],country:C[Math.floor(R()*C.length)],score,eaten:Math.round(score/(95+R()*60)),tier:Math.min(4,1+Math.floor(R()*R()*4+(1-k)*1.6)),secs,at:new Date(now-Math.floor(R()*6*86400000))});
    }
  }
  return out;
};
