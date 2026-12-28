// Makes the JSON file of louage fares that the server reads, from the Transport Ministry's price lists, one PDF a governorate:
//   https://www.transport.tn/uploads/tarif/2020/<Governorate>-2020.pdf
//   for each: pdftotext -bbox <Governorate>-2020.pdf lists/<Governorate>.html
//   (the file for Sousse is damaged on the ministry's site: open and save it with PyMuPDF first)
//   npm run data:louage -- ./lists
// In the PDFs the Arabic is written backwards and its joined letters are broken ("القئ ر وان" for القيروان).
// So each name is reduced to the letters that survive, and looked up in the lists of names below.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Governorate, Louage } from '../src/data/types.ts';

const [folder] = process.argv.slice(2);
if (!folder) throw new Error('Usage: npm run data:louage -- <folder of pdftotext -bbox files>');
const places = JSON.parse(readFileSync(new URL('../src/data/places.json', import.meta.url), 'utf8')) as Governorate[];

/** File name of each list → the governorates it covers. The four lists of Greater Tunis have the same content, so one is read. */
const lists: Record<string, string[]> = {
  Tunis: ['Tunis', 'Ariana', 'Ben Arous', 'Manouba'], Nabeul: ['Nabeul'], Bizerte: ['Bizerte'], Beja: ['Béja'], Jendouba: ['Jendouba'], Kef: ['Le Kef'], Siliana: ['Siliana'],
  Kairouan: ['Kairouan'], Kasserine: ['Kasserine'], SidiBouzid: ['Sidi Bouzid'], Sousse: ['Sousse'], Monastir: ['Monastir'], Mahdia: ['Mahdia'], Sfax: ['Sfax'], Gafsa: ['Gafsa'],
  Tozeur: ['Tozeur'], Kebeli: ['Kébili'], Gabes: ['Gabès'], Medenine: ['Médenine'], Tataouine: ['Tataouine'],
};

const letters = (text: string) => text.replace(/[أإآ]/g, 'ا').replace(/[^ء-ي]/g, '').replace(/اال/g, 'الا'); // the PDFs swap "لأ" too
/** What is left of a name once the letters that the PDFs break are taken out. */
const bones = (text: string) => letters(text).replace(/[رزنئبيثـى]/g, '');

/** Names whose bones fit two places, as the PDFs write them. */
const exact: Record<string, [ar: string, fr: string]> = {
  نبر: ['نبر', 'Nebeur'], نئر: ['نبر', 'Nebeur'], بازينة: ['بازينة', 'Bazina'], ربانة: ['ربانة', 'Robbana'], فريانة: ['فريانة', 'Feriana'], فرنانة: ['فرنانة', 'Fernana'],
  زرمدين: ['زرمدين', 'Zeramdine'], بهرة: ['بهرة', 'Bahra'], مزونة: ['المزونة', 'Mezzouna'], القريعي: ['القريعي', 'El Gria'], القرع: ['القرع', 'El Groa'],
  الوديان: ['الوديان', 'El Oudiane'], تونير: ['تونين', 'Tounine'], الشس: ['السرس', 'Sers'], شبيكة: ['بوشبكة', 'Bou Chebka'], الكبارة: ['الكبارة', 'El Kabbara'],
};
/** Places that are not a city of `places.json`, or are written differently there. */
const named = `
بنان=Bennane
بالأحمر=Bel Ahmar
الأخوات=Lakhouet
الأبيقلة=Labigla
الامهدية=Mahdia=المهدية
أجيم=Ajim
راس الجدير=Ras Jedir
راس جدير=Ras Jedir=راس الجدير
استفطيمي=Stiftimi
ياسمينة=Yasmina
براكة الساحل=Barraket Essahel
نابل=Nabeul
الزارات=Zarat
البئر الأحمر=Bir Lahmar
الرياض=Erriadh
بئر الثلاثين=Bir Thlathine
بئر الثالثين=Bir Thlathine=بئر الثلاثين
الزاوية=Ezzaouia
التاللسة=Tlelsa=التلالسة
البرجين=Borjine
الرجاء=Erraja
الجامع الأسود=Jamaa Lassoued
الجدارية=Jedaria
الجرسين=Jersine
الجرف=El Jorf
الجواودة=Jaouaouda
الحاجب=Hajeb El Ayoun=حاجب العيون
الحاجب حاجب العيون=Hajeb El Ayoun=حاجب العيون
الحسيان=El Hessiane
الحشيشينة=Hachichina
الحكائمة=Hkaima
الخزازية=Khazazia
الخربة=El Khirba
الختمين=El Khetmine=الخيتمين
خيتمين=El Khetmine=الخيتمين
الرندي=Rondi
الساقية=Sakiet Sidi Youssef=ساقية سيدي يوسف
السبالة=Cebalet Ouled Asker=السبالة
السقي=Essegui
السلوقية=Slouguia
السويح=Essouayah
السويحل=Souihel
الشتوين=Chetouine
النبش=El Nebech
الشهبانية=Chahbania
الشوارعية=Chouariaa
الضربانية=Dhorbania=الضربانية
الصاة=Dhorbania=الضربانية
الصحراوي=Sahraoui
الصعدة=Saada
الرصيفات=Rsifet
الصواف=Saouaf=صواف
العرايضة=Laraidha
العارف=El Aref
العلا=El Ala=العلاء
العال=El Ala=العلاء
العالء=El Ala=العلاء
العقلة=El Ogla
العكاريت=El Akarit
الغرابات=Ghrabat
الغرابة=El Ghraba
الغضابنة=Ghedhabna
الفايض=Faiedh
النقر=Ennagr
القريبيس=El Gribis
القشعيين=Guechiine
القصرين=Kasserine
منزل تميم=Menzel Temime
القصر الجديد=Ksar Jedid
القنطرة=El Kantara
القلعة الخصباء=Kalaat Khasba
القلعة الخصبة=Kalaat Khasba=القلعة الخصباء
الكنايس=El Knaies
اللواتة=Louata
الماي=El May
الميناء=Port de Zarzis=ميناء جرجيس
الماتلين=Metline
الماجل=El Majel
المرة=El Morra
المردين=El Mourdine
المدو=El Medou
المسعدين=Messaadine
المنشار=El Mounchar
المنصف=El Moncef
المطار=Aéroport de Djerba=مطار جربة
المظيلة=Mdhila
الموانسة=Mouansa
الهشام=El Hicham
الهوارب=El Haouareb
الزوارع=Zouaraa
الزواوين=Zaouaouine
الوسلاتية=Oueslatia
الوسالتية=Oueslatia=الوسلاتية
الوردانين=El Ouerdanine
بازمة=Bazma
أولاد الشامخ=Ouled Chamekh
أوالد الشامخ=Ouled Chamekh=أولاد الشامخ
أوالد حفوز=Ouled Haffouz=أولاد حفوز
أوالد عاشور=Ouled Achour=أولاد عاشور
أوالد منصور=Ouled Mansour=أولاد منصور
أوالد منصور بلخير=Ouled Mansour Belkhir=أولاد منصور بلخير
زاوية سوسة=Zaouiet Sousse
أوتيك زهانة=Utique (Zhana)=أوتيك (زهانة)
أوليس=Oulis
بنزرت=Bizerte
تيبار=Tibar
تانيت=Tanit
تالبت=Telept=تلابت
تلابت=Telept
تسكراية=Teskraya
توزر=Tozeur
تونس حدود الوالية=Tunis (limite du gouvernorat)=تونس (حدود الولاية)
برج العيفة=Borj El Aifa
جربة=Djerba
جربة بيتش=Djerba Beach
جربة منزل=Djerba Menzel=جربة منزل
جبل الوسط=Jebel Oust
جلولة=Jeloula
عين بطوم=Aïn Battoum
عين الرحمة=Aïn Errahma
عين بومرة=Aïn Boumerra
عين جلولة=Aïn Jeloula
جمنة=Jemna
حامة قابس=El Hamma=الحامة
حسي الجربي=Hassi Jerbi
حكيم=Hakim
حمادي=Hamadi
حمام الأنف=Hammam Lif
حمام بورقيبة=Hammam Bourguiba
حومة السوق=Houmt Souk
بني خالد=Beni Khalled
خنيس=Khniss
خلف هللا=Khalfallah=خلف الله
خوي الغدير=Khaoui El Ghedir
دار السالم=Dar Essalem=دار السلام
دار جربة=Dar Jerba
دغومس=Dghoumes
دقة الجديدة=Nouvelle Dougga=دقة الجديدة
دوز=Douz
ذهيبة=Dhehiba=الذهيبة
ساقية الخادم=Sakiet El Khadem
بن سالم=Ben Salem
سبيبة=Sbiba
سيدي ناجي=Sidi Naji
سيدي إسماعيل=Sidi Smail
سيدي الجديدي=Sidi Jedidi
سيدي سليم=Sidi Slim
سيدي عامر=Sidi Ameur
سيدي عثمان=Sidi Othman
سيدي عمر بن سالم=Sidi Amor Ben Salem
سيدي عمر بوحجلة=Sidi Amor Bou Hajla
سد مالق=Barrage Mellègue=سد ملاق
سيدي مسكين=Sidi Meskine
سدويكش=Sedouikech
سعيدان=Saïdane
سبع عوينات=Sabaa Aouinet
سمنجة=Smenja
نصر هللا=Nasrallah=نصر الله
سوق الأحد=Souk Lahad
سوق الجمعة=Souk Jemaa
شنني=Chenini
شربان=Chorbane
شاكمو=Chakmou
شنني الدويرات=Chenini Douiret
شيبة=Chiba
شط مريم=Chott Meriem
شكيربان=Chkirben
شبيكة=Chebika
شبيكة توزر=Chebika (Tozeur)
بشلي=Bechelli
شماخ=Chammakh
شماخ حسي الجربي=Chammakh Hassi Jerbi
صيادة=Sayada
صانغو=Sangho
صدر بعل=Sidr Baal
صدغيان=Sedghiane
طنبار=Tombar
عين السنوسي=Aïn Snoussi
عرام=Arram
عين غالل=Aïn Ghelal=عين غلال
زعفران=Zaafrane
بئر علي=Bir Ali Ben Khalifa=بئر علي بن خليفة
علوان=Alouane
بن عون=Sidi Ali Ben Aoûn=سيدي علي بن عون
عوسجة=Aousja
غيزن=Ghizen
غيدمة=Ghidma
بن غيلوف=Ben Ghilouf
غمراسن قصر الحدادة بني خداش=Beni Khedech=بني خداش
رفراف=Rafraf
نفزة=Nefza
بئر فندرة=Bir Fendra
فطناسة=Fatnassa
زرقين=Zerkine
قبالط=Goubellat=قبلاط
قالالة=Guellala=قلالة
قاللة=Guellala=قلالة
قربة=Korba
قرية سيدي سعد=Sidi Saad
قصر الحدادة=Ksar Hadada
قصر الشيخ=Ksar Cheikh
قصيبة سوسة=Ksibet Sousse
قصر عون=Ksar Aoun
قصر مزوار=Ksar Mezouar
قصر هالل=Ksar Hellal=قصر هلال
نقطة=Nakta
قرقور=Gargour
قبلي=Kébili
قلعة الحصاد=Kalaat El Hassad
برقو=Bargou
كتانة=Kettana
كسرى=Kesra
كشى=Kesra=كسرى
كركر=Kerker
كواترو=Cuatro
كوتين=Koutine
كروسية=Kroussia
نزل ياتي=Hôtel Yati
نزل يابي=Hôtel Yati=نزل ياتي
نزل الجزيرة=Hôtel El Jazira
نزل بالم بيتش=Hôtel Palm Beach
نزل المدينة=Hôtel Medina
نزل بالمريفا=Hôtel Palmariva
نزل أبو نواس=Hôtel Abou Nawas
بنبلة=Bembla
نزل بنلوب=Hôtel Penelope
ليماقس=Limagues
لمطة=Lamta
مارث=Mareth
مزراية=Mezraya
ماجل بلعباس=Majel Bel Abbès
ميناكس=Meninx
محطة البرقري=Station Bargui
بن محمد=Ben Mohamed
محبوبين=Mahboubine
مدنين=Médenine
ميدون=Midoun
بني مطير=Beni M'Tir
مطماطة القديمة=Matmata=مطماطة
منزل عبد الرحمان=Menzel Abderrahmane
م عبد الرحمان=Menzel Abderrahmane=منزل عبد الرحمان
بني معقل=Beni Maaguel
مكثر=Makthar
منزل النور=Menzel Ennour
مليتة=Mellita
منزل حياة=Menzel Hayet
منزل كامل=Menzel Kamel
منزل ميمون=Menzel Mimoun
م بورقيبة=Menzel Bourguiba=منزل بورقيبة
زهانة=Zhana
هبيرة=Hebira
زهرة مدين عمدون=Amdoun=زهرة مدين (عمدون)
وادي الزرقاء=Oued Zarga
وادي غريب=Oued Ghrib
وادي كساب=Oued Kasseb
بوحجر=Bouhjar
وشتاتة=Ouechtata
بوشبكة=Bou Chebka
بوغرارة=Boughrara
نويل=Nouail
بورويس=Sidi Bourouis=سيدي بورويس
بني حسان=Beni Hassen
بني مهيرة=Beni Mehira
منزل المهيري=Menzel Mehiri
رمادة=Remada
`;
const byBones = new Map<string, [ar: string, fr: string]>();
for (const governorate of places) {
  byBones.set(bones(governorate.ar), [governorate.ar, governorate.fr]);
  for (const city of governorate.cities) if (!byBones.has(bones(city.ar))) byBones.set(bones(city.ar), [city.ar, city.fr]);
}
for (const line of named.trim().split('\n')) {
  const [ar, fr, shown = ar] = line.split('=') as [string, string, string?];
  byBones.set(bones(ar), [shown, fr]);
}

/** Places that appear only as "via". */
const onTheWay = `
الصفصاف=Safsaf
الطريق السيارة=motorway
ط س=motorway
الط س=motorway=الطريق السيارة
ط=motorway=الطريق السيارة
الطريق الوطنية=main road
ط الوطنية=main road=الطريق الوطنية
ط و=main road=الطريق الوطنية
الباطن=El Baten
الزوارين=Zouarine
الشارب=Chareb
الشيعة=Chiaa=الشيعة
الطريق الشيعة=Chiaa=الشيعة
الغابات=El Ghabet
المحاسن=El Mahassen
المعاذب=El Maadheb
بوثدي=Bouthadi
حي الرياض=Cité Erriadh
سيدي عبد العزيز=Sidi Abdelaziz
سيدي منصور=Sidi Mansour
عين زريق=Aïn Zrig
عين سليمان=Aïn Slimane
عوانة=Aouana
فايض=Faiedh=الفايض
الأحمر=Bir Lahmar=البئر الأحمر
قراقر=Grager
البليدات=Blidet
طريق سجنان=Sejnane=سجنان
عمدون=Amdoun=زهرة مدين (عمدون)
اجة=Béja=باجة
عين بومرة=Aïn Boumerra
الناضور=Ennadhour=الناظور
عين دراهم زهرة مدين عمدون=Amdoun=زهرة مدين (عمدون)
`;
const via = new Map<string, [ar: string, fr: string]>();
for (const line of onTheWay.trim().split('\n')) {
  const [ar, fr, shown = ar] = line.split('=') as [string, string, string?];
  via.set(bones(ar), [fr === 'motorway' ? 'الطريق السيارة' : shown, fr]);
}

interface Row { list: string; price: number; label: string }
const marks = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\u064b-\u0652]/g;
const entities: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"' };

/** Reads one list: puts the words back into lines by their position on the page, and each line next to its price. */
function read(list: string): Row[] {
  const rows: Row[] = [];
  for (const [index, page] of readFileSync(join(folder!, `${list}.html`), 'utf8').split('<page ').slice(1).entries()) {
    const words = [...page.matchAll(/<word xMin="([\d.-]+)" yMin="([\d.-]+)" xMax="([\d.-]+)" yMax="([\d.-]+)">(.*?)<\/word>/g)].flatMap(([, left, top, right, bottom, raw]) => {
      const text = raw!.replace(/&\w+;/g, (entity) => entities[entity] ?? entity).replace(marks, '').trim();
      return text ? [{ left: Number(left), right: Number(right), y: (Number(top) + Number(bottom)) / 2, x: (Number(left) + Number(right)) / 2, text: /[\u0600-\u06ff]/.test(text) ? [...text].reverse().join('') : text }] : [];
    });
    const prices = words.filter(({ text }) => /^(?:\d{3,5}|0)$/.test(text) && text !== '2020' && text !== '2018');
    const columns: number[][] = [];
    for (const x of prices.map((word) => word.x).sort((a, b) => a - b)) (columns.length && x - columns.at(-1)!.at(-1)! < 25 ? columns.at(-1)! : (columns.push([]), columns.at(-1)!)).push(x);
    const centres = columns.filter((column) => column.length > 1).map((column) => (column[0]! + column.at(-1)!) / 2);
    for (const [n, centre] of centres.entries()) {
      const end = (centres[n + 1] ?? Infinity) - 18;
      const mine = prices.filter(({ x }) => Math.abs(x - centre) < 30).sort((a, b) => a.y - b.y);
      const near = words.filter((word) => !prices.includes(word) && word.x > centre + 3 && word.x < end && word.y > mine[0]!.y - 22 && word.y < mine.at(-1)!.y + 22);
      const lines: (typeof words)[] = [];
      for (const word of near.filter(({ text }) => text.length > 1).sort((a, b) => a.y - b.y)) {
        if (lines.length && word.y - lines.at(-1)![0]!.y < 4.5) lines.at(-1)!.push(word);
        else lines.push([word]);
      }
      for (const word of near.filter(({ text }) => text.length === 1)) {
        const [line] = [...lines].sort((a, b) => Math.abs(a[0]!.y - word.y) - Math.abs(b[0]!.y - word.y));
        if (line && Math.abs(line[0]!.y - word.y) < 8) line.push(word);
      }
      let blocks: { text: string; ys: number[] }[] = [];
      for (const line of lines) {
        const text = line.sort((a, b) => b.right - a.right).map((word) => word.text).join(' ').replace('قفصة حومة', 'قفصة - حومة'); // the one line without a dash
        if (/الخط|مليم|بداية|لواج/.test(text) || (text.startsWith('والية ') && !text.includes('حدود'))) continue;
        if (!blocks.length || /\s[-–ـ]+|[ـ–]/.test(` ${text} `)) blocks.push({ text, ys: [line[0]!.y] });
        else (blocks.at(-1)!.text += ` ${text}`), blocks.at(-1)!.ys.push(line[0]!.y);
      }
      const spot = `${list} ${index + 1}.${n}`;
      if (blocks.length > mine.length && !/[-–ـ]/.test(blocks[0]!.text)) blocks = blocks.slice(1);
      if (firstLine[spot]) blocks.unshift({ text: firstLine[spot], ys: [mine[0]!.y] });
      const byHand = corrected[spot];
      if (byHand) rows.push(...byHand.map(([price, label]) => ({ list, price, label })));
      else if (blocks.length !== mine.length) throw new Error(`${spot}: ${mine.length} prices for ${blocks.length} lines\n${blocks.map(({ text }) => text).join('\n')}`);
      else {
        for (const [i, { y, text }] of mine.entries()) if (Math.min(...blocks[i]!.ys.map((other) => Math.abs(other - y))) > (blocks[i]!.text.length > 24 || spot === 'Nabeul 1.0' ? 20 : 6)) throw new Error(`${spot}: ${text} is not beside ${blocks[i]!.text}`);
        rows.push(...mine.map(({ text }, i) => ({ list, price: Number(text), label: blocks[i]!.text })));
      }
    }
  }
  return rows;
}
/** Lines that could not be read by position, copied from the page by eye. */
const firstLine: Record<string, string> = { 'Sfax 2.0': 'صفاقس - بوفيشة' };
const corrected: Record<string, [price: number, label: string][]> = {
  'SidiBouzid 2.0': [[16300, 'سيدي علي بن عون - المهدية'], [13650, 'سيدي بوزيد - المهدية'], [14900, 'بن عون - قابس عبر قفصة'], [13600, 'بن عون - قابس عبر المزونة والصخيرة']],
};

const unknown = new Map<string, string>();
function town(raw: string, list: string, extra?: typeof via, toGafsa = false): [ar: string, fr: string] {
  const text = letters(raw);
  // The Hamma of the Tozeur region, not the one of Gabès.
  // Kairouan's list gives the two fares of the oasis near Tozeur to the Chebika it knows.
  if (text === 'الشبيكة' && list === 'Kairouan' && toGafsa) return ['شبيكة توزر', 'Chebika (Tozeur)'];
  if (text === 'الحامة' && (list === 'Tozeur' || list === 'Gafsa')) return ['حامة الجريد', 'El Hamma du Jérid'];
  const found = exact[text] ?? extra?.get(bones(raw)) ?? byBones.get(bones(raw));
  if (!found) unknown.set(text, `${list}: ${raw}`);
  return found ?? [raw, '?'];
}
const roads: [RegExp, string][] = [[/GP ?15|P ?15/, 'P15'], [/GP ?1/, 'P1'], [/p ?13|طر? ?13/i, 'P13'], [/c ?81|ط ?81/i, 'C81'], [/ج|C ?26/, 'C26']];
/** "عبر الصخيرة وقبلي و ط س" → the places and roads that a line passes. */
function passes(raw: string, list: string): [ar: string, fr: string][] {
  const parts = raw.replace(/V\d+/g, '').replace('منصورو', 'منصور و ').split(/\s+و\s*(?=\S)|\s+[-–]\s+/).map((part) => part.trim()).filter((part) => /[ء-ي\dA-Z]/i.test(part));
  const all = parts.map((part): [string, string] => {
    if (/^(?:و )?(?:ط ?\.? ?س ?\.? ?)?(?:أ ?1|A1)/.test(part) || /^ط ?\. ?س|^(?:ال)?ط ?س/.test(part)) return ['الطريق السيارة', 'motorway'];
    const road = /\d/.test(part) && roads.find(([pattern]) => pattern.test(part));
    if (road) return [`الطريق ${road[1]}`, `road ${road[1]}`];
    return town(part, list, via);
  });
  return all.filter(([, fr], i) => all.findIndex((other) => other[1] === fr) === i);
}

const found = new Map<string, { a: [string, string]; b: [string, string]; via: [string, string][]; prices: Map<number, string[]> }>();
for (const list of Object.keys(lists))
  for (const { price, label } of read(list)) {
    if (!price) continue; // Gafsa's list says 0 for Douz
    const text = label.replace(/\s*دون\s+اعتبار.*/, '').replace(/V\d+.*/, '').replace(/^\s*[-–]\s*/, '').replace(/عي ?ر? ?[نز]+ (?=[ء-ي])/g, 'عين ').replace(/\s+/g, ' ')
      .replace('( عي ر كندار ) السبيخة - سوسة', 'السبيخة - سوسة عبر كندار').replace(/^(?:ط )?س \) /, '').replace(/الق[ئيب]? ?ر? ?وان/g, 'القيروان').replace('توزرعب', 'توزر عب').replace(/( ز+)+$/, '').replace(/^(شبيكة توزر) (.*) - قفصة$/, '$1 - قفصة $2').replace('السوق خلف', 'السوق عبر خلف').trim();
    const [, first, rest] = /^(.*?)\s*(?:[-–]+|ـ+(?=\s)|(?<=\s)ـ+)\s*(.*)$/.exec(text.replace(/(?<=\S) ?ـ+(?=\S)/g, '')) ?? [];
    if (!first || !rest) throw new Error(`${list}: no two ends in "${label}"`);
    const [second, ...way] = rest.split(/(?<=\s)(?:(?:ع[بيئثن]|[بيئثن]ع) ?ر|عبر)(?=\s|$|[ء-ي])\s*/);
    const [a, b] = [town(first, list, undefined, second!.trim() === 'قفصة'), town(second!, list)].sort(([, x], [, y]) => (x < y ? -1 : 1)) as [[string, string], [string, string]];
    const stops = way.length ? passes(way.join(' و '), list) : [];
    const id = [a[1], b[1], ...stops.map(([, fr]) => fr).sort()].join('|');
    const route = found.get(id) ?? { a, b, via: stops, prices: new Map() };
    route.prices.set(price, [...new Set([...(route.prices.get(price) ?? []), list])]);
    found.set(id, route);
  }
if (unknown.size) throw new Error(`Unknown names:\n${[...unknown.values()].join('\n')}`);

const names = [...new Map([...found.values()].flatMap(({ a, b, via: stops }) => [a, b, ...stops]).map((name) => [name[1], name])).values()].sort(([, a], [, b]) => a.localeCompare(b, 'fr'));
const id = ([, fr]: [string, string]) => names.findIndex((name) => name[1] === fr);
const governorates = Object.values(lists).flat();
const data: Louage = {
  names: names.map(([ar, fr]) => [fr, ar]),
  governorates,
  routes: [...found.values()].map(({ a, b, via: stops, prices }): Louage['routes'][number] => [id(a), id(b), stops.map(id), [...prices].map(([price, from]) => [price, from.map((list) => governorates.indexOf(lists[list]![0]!))])]).sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[3][0]![0] - y[3][0]![0]),
};
writeFileSync(new URL('../src/data/louage.json', import.meta.url), `{"names":${JSON.stringify(data.names)},\n"governorates":${JSON.stringify(governorates)},\n"routes":[\n${data.routes.map((route) => JSON.stringify(route)).join(',\n')}\n]}\n`);
const twice = data.routes.filter(([, , , prices]) => prices.flatMap(([, from]) => from).length > 1);
const differ = data.routes.filter(([, , , prices]) => prices.length > 1);
console.log(`${data.routes.length} routes between ${new Set(data.routes.flatMap(([a, b]) => [a, b])).size} places; ${twice.length} are in several lists, of which ${differ.length} with two prices:`);
for (const [a, b, stops, prices] of differ) console.log(' ', data.names[a]![0], '-', data.names[b]![0], stops.map((stop) => data.names[stop]![0]).join('+'), prices.map(([price, from]) => `${price} (${from.map((list) => governorates[list]).join(', ')})`).join(' / '));
