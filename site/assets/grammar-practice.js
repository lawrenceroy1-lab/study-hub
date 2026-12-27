(() => {
"use strict";
const cards = [["Basics","Subject and verb","A complete statement normally has a subject and a verb.","ประโยคบอกเล่าที่สมบูรณ์มักมีประธานและกริยา","完整的陈述句通常有主语和谓语动词。","Lily reads.","Lily ___ every morning. (read)","reads","With she, he or a name, add -s in the simple present."],["Basics","Subject–verb agreement","Use am with I, is with one person or thing, and are with you or plural subjects.","ใช้ am กับ I, is กับประธานเอกพจน์ และ are กับ you หรือพหูพจน์","I 用 am，单数第三人称用 is，you 和复数主语用 are。","Tom is ready. They are ready.","The books ___ on the desk.","are","Books is plural, so use are."],["Basics","Articles: a and an","Use a before a consonant sound and an before a vowel sound when introducing one countable thing.","ใช้ a หน้าคำที่ขึ้นต้นด้วยเสียงพยัญชนะ และ an หน้าเสียงสระ เมื่อกล่าวถึงสิ่งที่นับได้หนึ่งสิ่ง","首次提到一个可数事物时，辅音音素前用 a，元音音素前用 an。","an hour, a university","Emma has ___ umbrella.","an","Umbrella starts with a vowel sound."],["Basics","Article: the","Use the when the listener knows which specific thing you mean.","ใช้ the เมื่อผู้ฟังรู้ว่าหมายถึงสิ่งใดโดยเฉพาะ","当听者知道具体指什么时，用 the。","I found a key. The key was under the chair.","I saw a dog. ___ dog was brown.","the","The dog is the one already mentioned."],["Basics","Plural nouns","Most countable nouns add -s or -es. Some plurals are irregular.","คำนามนับได้ส่วนใหญ่เติม -s หรือ -es บางคำเปลี่ยนรูป","大多数可数名词加 -s 或 -es 变复数，有些是不规则变化。","one box, two boxes; one child, two children","one child, three ___","children","The plural of child is children."],["Basics","Object pronouns","Use me, you, him, her, it, us and them after a verb or preposition when they receive the action.","ใช้ me, you, him, her, it, us และ them เป็นกรรมหลังกริยาหรือบุพบท","作动词或介词的宾语时，用 me、you、him、her、it、us、them。","Emma helped him.","Tom saw Lily. Tom saw ___.","her","Her refers to Lily as the object."],["Basics","Possessive determiners","My, your, his, her, its, our and their go before a noun to show belonging.","my, your, his, her, its, our และ their วางหน้าคำนามเพื่อแสดงความเป็นเจ้าของ","my、your、his、her、its、our、their 放在名词前表示所属关系。","This is our classroom.","Lily has a bag. This is ___ bag.","her","Her goes before bag."],["Basics","Adjectives and adverbs","An adjective describes a noun; an adverb can describe how an action happens.","คำคุณศัพท์ขยายคำนาม คำกริยาวิเศษณ์สามารถบอกลักษณะการกระทำ","形容词修饰名词；副词可以说明动作怎样发生。","a quiet room; speak quietly","Please speak ___. (quiet)","quietly","Quietly describes the action speak."],["Basics","Comparatives","Compare two things using -er with many short adjectives or more with many longer ones.","เปรียบเทียบสองสิ่งโดยเติม -er สำหรับคำคุณศัพท์สั้นหลายคำ หรือใช้ more กับคำที่ยาวกว่า","比较两个事物时，许多短形容词加 -er，较长的形容词常用 more。","The blue bag is heavier than the red bag.","This road is ___ than that road. (long)","longer","Long becomes longer."],["Basics","Prepositions of time","Use at for a clock time, on for a day or date, and in for a month, year or longer time period.","ใช้ at กับเวลา, on กับวันหรือวันที่ และ in กับเดือน ปี หรือช่วงเวลาที่ยาวกว่า","具体时刻用 at，某一天或日期用 on，月份、年份或较长的时间段用 in。","at 8 a.m.; on Monday; in January","The lesson starts ___ 9 a.m.","at","A clock time takes at."],["Basics","Conjunctions","And adds information, but contrasts ideas, and because introduces a reason.","and เชื่อมข้อมูลเพิ่มเติม, but แสดงความขัดแย้ง และ because นำหน้าเหตุผล","and 表示补充，but 表示转折，because 引出原因。","I stayed inside because it rained.","I was tired, ___ I finished my homework. (contrast)","but","But joins contrasting ideas."],["Basics","Modal verbs","Can, could, should, must and may are normally followed by the base form of a verb.","ตามหลัง can, could, should, must และ may ด้วยกริยารูปพื้นฐาน","can、could、should、must、may 后通常接动词原形。","You should rest.","She can ___ very fast. (run)","run","After can, use the base verb."],["Present","Simple present","Use it for routines and general facts. Add -s or -es with he, she or it in affirmative sentences.","ใช้กับกิจวัตรและข้อเท็จจริงทั่วไป เติม -s หรือ -es เมื่อประธานเป็น he, she หรือ it ในประโยคบอกเล่า","用于习惯和一般事实；肯定句中第三人称单数常加 -s 或 -es。","James walks to school every day.","Sophie ___ chess on Fridays. (play)","plays","Sophie is third-person singular."],["Present","Present continuous","Use am/is/are + verb-ing for an action happening now or around now.","ใช้ am/is/are + กริยาเติม -ing กับการกระทำที่กำลังเกิดขึ้น","用 am/is/are + 动词-ing 表示现在或近期正在发生的动作。","Emma is drawing now.","They ___ football right now. (play)","are playing","They takes are; play becomes playing."],["Present","Present perfect","Use have/has + past participle for past actions or experiences connected with now.","ใช้ have/has + กริยาช่องที่ 3 กับเหตุการณ์หรือประสบการณ์ในอดีตที่เชื่อมโยงกับปัจจุบัน","have/has + 过去分词表示与现在有关的过去动作或经历。","Lily has finished her work.","Tom ___ his lunch already. (eat)","has eaten","Tom takes has; eaten is the past participle."],["Present","Present perfect continuous","Use have/has been + verb-ing for an activity continuing to now or recently stopped.","ใช้ have/has been + กริยาเติม -ing กับกิจกรรมที่ดำเนินมาจนถึงตอนนี้หรือเพิ่งหยุด","have/has been + 动词-ing 表示持续到现在或刚停止的活动。","I have been reading for an hour.","She ___ for an hour and is still studying. (study)","has been studying","She takes has been, followed by studying."],["Past","Simple past","Use the simple past for a completed event at a past time.","ใช้กับเหตุการณ์ที่เสร็จสิ้นแล้วในอดีต","用于过去某个时间已经完成的事件。","Tom visited a museum yesterday.","We ___ a movie yesterday. (watch)","watched","Yesterday indicates a completed past event."],["Past","Past continuous","Use was/were + verb-ing for an action in progress at a past time.","ใช้ was/were + กริยาเติม -ing กับเหตุการณ์ที่กำลังเกิดขึ้น ณ เวลาในอดีต","was/were + 动词-ing 表示过去某时正在进行的动作。","I was reading when you called.","They ___ at 5 p.m. yesterday. (run)","were running","They takes were; double the n in running."],["Past","Past perfect","Use had + past participle for an event completed before another past event.","ใช้ had + กริยาช่องที่ 3 กับเหตุการณ์ที่เสร็จก่อนอีกเหตุการณ์หนึ่งในอดีต","had + 过去分词表示在另一过去事件之前已完成的动作。","The bus had left before we arrived.","The lesson ___ before Tom arrived. (start)","had started","Had started marks the earlier past event."],["Past","Past perfect continuous","Use had been + verb-ing for the duration of an activity leading up to a past time.","ใช้ had been + กริยาเติม -ing เพื่อบอกช่วงเวลาที่กิจกรรมดำเนินมาก่อนเวลาในอดีต","had been + 动词-ing 表示持续到过去某个时间之前的活动。","She had been waiting for ten minutes when he arrived.","They ___ for an hour before the rain stopped them. (play)","had been playing","The activity continued up to a past event."],["Future","Future with will","Use will + base verb for predictions, promises or decisions made as you speak.","ใช้ will + กริยารูปพื้นฐาน สำหรับการคาดการณ์ คำสัญญา หรือการตัดสินใจขณะพูด","will + 动词原形可表示预测、承诺或说话时作出的决定。","I think it will rain tomorrow.","I promise I ___ you tomorrow. (help)","will help","Will is followed by the base verb."],["Future","Future continuous","Use will be + verb-ing for an action in progress at a future time.","ใช้ will be + กริยาเติม -ing กับการกระทำที่กำลังเกิดขึ้น ณ เวลาในอนาคต","will be + 动词-ing 表示将来某时正在进行的动作。","At 8 tomorrow, I will be studying.","At 7 tomorrow, Emma ___ dinner. (eat)","will be eating","Use will be followed by eating."],["Future","Future perfect","Use will have + past participle for an action completed by a future time.","ใช้ will have + กริยาช่องที่ 3 กับเหตุการณ์ที่จะเสร็จภายในเวลาในอนาคต","will have + 过去分词表示到将来某个时间前已完成的动作。","By Friday, we will have finished the project.","By noon, Lily ___ her work. (finish)","will have finished","By noon sets a future completion point."],["Future","Future perfect continuous","Use will have been + verb-ing to show how long an activity will have continued by a future time.","ใช้ will have been + กริยาเติม -ing เพื่อบอกระยะเวลาที่กิจกรรมจะดำเนินมาจนถึงเวลาในอนาคต","will have been + 动词-ing 表示到将来某个时点为止，活动将已持续多久。","By May, he will have been teaching for a year.","By 4 p.m., Tom ___ for two hours. (study)","will have been studying","The duration is measured up to a future point."]];
const $ = id => document.getElementById(id);
const cfg = document.documentElement.dataset;
const secondary = cfg.lang === "zh" ? 4 : 3;
const lang = cfg.lang === "zh" ? "zh-Hans" : "th";
const label = cfg.lang === "zh" ? "中文" : "ไทย";
let group = "All", index = 0, translation = true;
const results = new Map();
const subset = () => cards.filter(c => group === "All" || c[0] === group);
const normalize = s => String(s).trim().toLowerCase().replace(/[.!?]+$/,"").replace(/\s+/g," ");
const current = () => subset()[index];
function render() {
  const list = subset(), c = current();
  $("counter").textContent = `Rule ${index+1} of ${list.length}`;
  $("title").textContent = c[1];
  $("rule").textContent = c[2];
  $("translation").textContent = c[secondary]; $("translation").lang = lang; $("translation").hidden = !translation;
  $("example").textContent = c[5]; $("question").textContent = c[6];
  $("answer").value = results.get(c)?.value || "";
  $("feedback").textContent = "";
  $("feedback").className = "feedback";
  $("solution").hidden = true; $("solution").textContent = "";
  $("show").textContent = "Show answer";
  $("previous").disabled = index === 0;
  $("next").disabled = index === list.length-1;
  $("progress").textContent = `${list.filter(x=>results.get(x)?.correct).length} / ${list.length} correct`;
  $("progressbar").max = list.length;
  $("progressbar").value = list.filter(x=>results.get(x)?.correct).length;
}
function check(e) {
  e.preventDefault();
  const c=current(), value=$("answer").value;
  if (!value.trim()) { $("feedback").textContent="Type an answer first."; return; }
  const correct=normalize(value) === normalize(c[7]);
  results.set(c,{value,correct});
  $("feedback").className="feedback "+(correct?"correct":"retry");
  $("feedback").textContent=correct?"Correct! "+c[8]:"Not quite. Read the rule and try again.";
  const list=subset(), n=list.filter(x=>results.get(x)?.correct).length;
  $("progress").textContent=`${n} / ${list.length} correct`; $("progressbar").value=n;
}
function showAnswer() {
  const hidden=$("solution").hidden;
  $("solution").hidden=!hidden;
  $("solution").textContent=hidden?current()[7]+" · "+current()[8]:"";
  $("show").textContent=hidden?"Hide answer":"Show answer";
}
function fillPrint() {
  $("printgroup").textContent=group==="All"?"All topics":group+" grammar";
  const list=subset();
  $("printquestions").replaceChildren(...list.map((c,i)=>{
    const li=document.createElement("li");
    const top=document.createElement("strong");top.textContent=c[1];
    const q=document.createElement("p");q.textContent=c[6];
    const blank=document.createElement("div");blank.className="blank";
    li.append(top,q,blank);return li;
  }));
  $("printanswers").replaceChildren(...list.map(c=>{
    const li=document.createElement("li");li.textContent=c[7]+" · "+c[8];return li;
  }));
  $("printkey").hidden=!$("include-key").checked;
}
$("topic").addEventListener("change",e=>{group=e.target.value;index=0;render()});
$("translate").textContent=label+" on";
$("translate").setAttribute("aria-pressed","true");
$("translate").addEventListener("click",()=>{translation=!translation;$("translate").textContent=label+(translation?" on":" off");$("translate").setAttribute("aria-pressed",String(translation));$("translation").hidden=!translation;});
$("practice").addEventListener("submit",check);
$("show").addEventListener("click",showAnswer);
$("previous").addEventListener("click",()=>{if(index>0){index--;render();$("title").focus()}});
$("next").addEventListener("click",()=>{if(index<subset().length-1){index++;render();$("title").focus()}});
$("print").addEventListener("click",()=>{fillPrint();window.print()});
window.addEventListener("beforeprint",fillPrint);
$("back").addEventListener("click",()=>{if(history.length>1){history.back()}else{location.href="index.html"}});
render();
})();
