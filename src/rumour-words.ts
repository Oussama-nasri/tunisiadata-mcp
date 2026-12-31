// Finds the fact-checks that speak about the same thing as a message, in French, Arabic or English.
import { key } from './text.ts';

/** The same idea in three languages, by the start of its normalised words. "=" asks for the whole word. */
const ideas = `visa تاشير فيز
banq bank بنك بنوك بنكي مصرف
compt account حساب
epargn saving ادخار
interdi ban banned prohibit منع ممنوع يمنع حظر تحظر حجر تحجير
suppr cancel annul حذف تحذف يحذف الغاء يلغي تلغي الغي الغت
sante health صحه صحي
minister ministr وزاره وزير وزرا
presid رئيس رئاس
hopita hospital clinique مستشف مصح
malad diseas sickn مرض امراض وباء اوبئ epidem
vaccin تلقيح لقاح لقاحات تطعيم
medicam medicin medecin doctor دواء ادويه طبيب اطباء
mort deces deced dead death mouru وفاه توفي وفيات موت ميت
arret arrest interpel ايقاف اعتقال القبض توقيف
prison jail سجن
polic شرطه امن =amn
armee militair army جيش عسكري
migrant immigr irregul مهاجر هجره لاجئ refugi
african subsaharien افارقه افريقي جنوب
ecole school scolair elev student etudian مدرس تلميذ تلاميذ طلبه طالب
exam bacalaureat باكالوري امتحان مناظر concour
universit جامع
vacanc holiday عطله عطل ferie
salair wage smig اجور اجر جرايه جرايات مرتب رواتب pension retrait تقاعد متقاعد
aide prime allocation منحه اعان مساعد
prix price سعر اسعار ثمن
taxe impot tax ضريب اداء معلوم
dinar دينار
bilet monnai عمله نقدي ورقه
essenc carburan fuel petrol بنزين محروقات نفط بترول
gaz =gas غاز
electric courant كهرباء كهربا steg ستاغ
=eau water =eaux ماء مياه sonede صوناد
baraj barage dam سد سدود
pain bread خبز farin فارين
huil =oil زيت oliv زيتون
lait milk حليب
viand meat لحم لحوم mouton sheep خروف اغنام اضاحي
frais fraise strawbery فراول
sucre سكر
cafe قهوه مقاه
seism trembl earthquake زلزال رجه
tempet storm عاصف اعصار
inondat flood فيضان سيول
incend fire حريق حرائق
chaleur heat حراره
neige snow ثلوج ثلج
grev strike اضراب
manifest protest مظاهر احتجاج مسير
elect vot انتخاب اقتراع
parlement assemble برلمان نواب نائب depute
constitut دستور
=loi =lois law قانون decret مرسوم
passeport passport جواز
nationalit citizenship جنسي
permis licenc رخص
voiture =car =cars vehicul سيار كرهب
avion plane vol =vols flight طائر رحل
aeroport airport مطار
train قطار
bateau navire ship سفين باخر
mosque مسجد مساجد =جامع =جوامع
prier prayer صلاه اذان adhan
ramadan رمضان
hajj pelerin حج عمره
voile niqab hijab نقاب حجاب
femme women woman امراه نساء مراه
enfant child babi bebe طفل اطفال رضيع
mariag mari زواج متزوج divorc طلاق
football =foot كره match مباراه
equip selection team منتخب
champion worldcup مونديال كاس
trump ترامب ترمب
=saied =kais =سعيد =قيس
ghanouchi ghanuchi غنوشي
meloni ميلوني
macron ماكرون
ugtt اتحاد syndicat نقاب
taboubi طبوبي
imf =fmi صندوق
europ اوروب
franc فرنس فرنسا
italy itali ايطالي
espagn spain اسباني
aleman german الماني
algeri جزاير جزائر
liby ليبي
maroc moroc مغرب
egypt مصر
iran ايران
israel اسرائيل صهيون
palestin gaza فلسطين غزه
chin صين
rusi روسي
turqu turk ترك
usa americ etatsuni امريك
arabi saoud سعودي
iraq irak عراق
tiktok تيكتوك تيك
facebook فيسبوك فايسبوك مارك zuckerberg meta
whatsapp واتساب
internet انترنت
messenger ماسنجر مسنجر pirat hack قرصن اختراق
video فيديو مقطع
photo image صوره صور
covid corona coronavirus كورونا كوفيد
ebola ايبولا
cancer سرطان
tabac cigaret chicha دخان سجاير شيش سجائر
drogue drug cocain مخدر كوكايين
animal chien dog كلاب كلب
=fin =end نهايه
=monde =world =عالم =عالمي
guere war حرب
bomb attent terror ارهاب تفجير قنبل
confinement lockdown couvre curfew جولان
etude study دراسه
emploi =job =jobs recrut انتداب شغل وظيف chomeur بطال
usine factor مصنع معمل
poste بريد
pret loan credit قرض قروض
carte card بطاقه
coup قطع انقطاع يقطع
reconnai recogni اعتراف يعترف
nucleair nuclear نووي`.split('\n').map((line) => line.trim().split(/\s+/));
/** Every beginning and every whole word, to find an idea without going through the list. */
const whole = new Map<string, string>();
const starts = new Map<string, string>();
ideas.forEach((words, id) => words.forEach((word) => (word.startsWith('=') ? whole.set(key(word.slice(1)), `#${id}`) : starts.set(key(word), `#${id}`))));
const longest = Math.max(...[...starts.keys()].map(({ length }) => length));
function idea(word: string): string | undefined {
  const exact = whole.get(word);
  for (let size = Math.min(longest, word.length); !exact && size > 1; size--) if (starts.has(word.slice(0, size))) return starts.get(word.slice(0, size));
  return exact;
}

/** Words that say nothing about the subject, the fact-checkers' own words, and Tunisia, which is in nearly every title. */
const empty = new Set(
  `le la les un une des du de au aux et ou en dans sur sous par pour avec sans ce cet cete ces se sa son ses leur leurs il ele ils eles on nous vous je tu qui que quoi dont est sont ete etre a ont ai as avoir ne pas plus non oui si mais comme tout tous toute toutes bien tres aussi meme entre vers chez depuis apres avant selon ainsi donc car cela ca ci
  vraiment coup faux fause fauses rumeur rumeurs intox info infos information informations verite vrai vraie vrais vraies virale viral virales virau partage partages publication publications page pages reseaux sociaux affirmation que quel quele quels queles comment pourquoi devoile dit disent savoir sait faut fait faits fake news the of to and or is are was were in on at by for with from that this it its has have had will be not true false rumour rumor story
  tunisie tunisien tunisiens tunisiene tunisienes tunisia tunisian tunisians tounes تونس تونسي تونسيه تونسيين تونسيون توانسه
  هل من في علي الي عن ان انه انها هذا هذه ذلك التي الذي مع بعد قبل كل ما لا لم لن هو هي او ثم قد كان كانت تم يتم حول خلال بين بسبب ضد عند منذ حتي غير خبر اخبار صحه حقيقه اشاعه متداول متداوله تداول زائف زائفه مضلل كاذب قديم قديمه صرح تصريح نشر نشرت رسميا بتاريخ شنوه شنوا فما فمه ياخي باش بش علاش وين
  demain aujourd hui hier lundi mardi mercredi jeudi vendredi samedi dimanche semaine jour jours partir message important urgent bonjour salut amis partager partagez cliquez lien voici annonce annoncee ete tomorow today
  يوم غدا غدوه اليوم امس الاحد الاثنين الثلاثاء الاربعاء الخميس الجمعه السبت عاجل هام شارك شاركو انشر اضغط الرابط رابط كلم
  janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre جانفي فيفري افريل ماي جوان جويليه اوت سبتمبر اكتوبر نوفمبر ديسمبر`.split(/\s+/),
);

/** The subject of one word, or nothing. */
function subject(raw: string): string | null {
  const plain = key(raw);
  if (plain.length < 3 || empty.has(plain) || /^\d+$/.test(plain)) return null;
  // "و", "ب", "ل", "ف", "ك" and "ال" are written joined to the word.
  const forms = /[\u0600-\u06ff]/.test(plain) ? [plain, plain.replace(/^(?:وال|بال|فال|كال|لل|ال)(?=.{2})/, ''), plain.replace(/^[وفبلك](?:ال|ل)?(?=.{3})/, '')] : [plain];
  if (forms.some((one) => empty.has(one))) return null;
  return forms.map(idea).find(Boolean) ?? stem(forms[1] ?? plain);
}
/** What a text speaks about. An apostrophe ends a word here: "l’eau" is about water. */
export function subjects(text: string, known = new Map<string, string | null>()): Set<string> {
  const out = new Set<string>();
  for (const raw of text.toLowerCase().replace(/https?:\/\/\S+/g, ' ').replace(/[أإآ]/g, 'ا').split(/[^\p{L}\p{M}\p{N}]+/u)) {
    if (!known.has(raw)) known.set(raw, subject(raw));
    const found = known.get(raw);
    if (found) out.add(found);
  }
  return out;
}
const stem = (word: string) => (/[\u0600-\u06ff]/.test(word) ? word.replace(/(?:يين|يون|ين|ون|ات|يه|ها|ه|ي)$/, '').slice(0, 6) || word : word.replace(/(?:ements?|ations?|es|s|e)$/, '').slice(0, 7) || word);

/** The titles nearest to the message, best first. A rare subject weighs more than a common one. `share`: how much of the title or of the message must be common to both. */
export function nearest<T extends { title: string }>(texts: string[], items: T[], limit: number, share = 0): T[] {
  const asked = texts.map((text) => subjects(text)).filter(({ size }) => size > 0);
  const known = new Map<string, string | null>();
  const all = items.map(({ title }) => subjects(title, known));
  const count = new Map<string, number>();
  for (const one of all) for (const word of one) count.set(word, (count.get(word) ?? 0) + 1);
  const weight = (word: string) => Math.log(1 + 1000 / (1 + (count.get(word) ?? 0)));
  const sum = (words: Iterable<string>) => [...words].reduce((total, word) => total + weight(word), 0);
  const scored = items.flatMap((item, i) => {
    const title = all[i]!;
    const best = asked.map((words) => {
      const shared = [...title].filter((word) => words.has(word));
      // One shared subject is enough only when there is nothing else on one side.
      if (!shared.length || (shared.length === 1 && Math.min(title.size, words.size) > 1)) return 0;
      const both = sum(shared);
      const parts = [both / sum(title), both / sum(words)].sort((a, b) => a - b) as [number, number];
      if (parts[1] < share) return 0;
      return 0.4 * parts[1] + 0.3 * parts[0] + 0.3 * Math.min(1, both / 15);
    });
    const score = Math.max(0, ...best);
    return score >= 0.4 ? [{ item, score }] : [];
  });
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map(({ item }) => item);
}
