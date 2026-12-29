"""Makes src/data/university.json from two PDFs of the Ministry of Higher Education:
the scores of the last student admitted (SCORES) and the guide of places left for the final round (PLACES),
which also has the formula of every programme and the scores of the year before,
and the ministry's table of distances, used for the bonus of 7%.
    python scripts/orientation/build.py scores.pdf places.pdf distances.pdf scripts/orientation/institutes.json > src/data/university.json
Needs pymupdf and pdftotext. institutes.json holds the French names, and the institutes that only the guide has."""
import collections, json, re, subprocess, sys, unicodedata
import pymupdf

BACS = {'آداب': 0, 'رياضيات': 1, 'علوم تجريبية': 2, 'إقتصاد وتصرف': 3, 'العلوم التقنية': 4, 'علوم الإعلامية': 5, 'رياضة': 6}
# The first two digits of a code are the region. Greater Tunis is one place in the ministry's table.
REGIONS = {'Tunis': '10-19', 'Bizerte': '20-21', 'Nabeul': '22,23,25', 'Zaghouan': '24', 'Sousse': '30-33', 'Monastir': '34,38', 'Mahdia': '36,37', 'Sfax': '40-44', 'Gabès': '50-53', 'Médenine': '54,55',
           'Gafsa': '60-62', 'Tozeur': '63', 'Kairouan': '70-72', 'Kasserine': '73,74', 'Sidi Bouzid': '75', 'Jendouba': '80,81', 'Le Kef': '82,83', 'Béja': '84,85', 'Siliana': '86', 'Tataouine': '57'}
SHARED = {'35': ('Sousse', 'Monastir'), '56': ('Kébili', 'Tataouine')}
HEAD = 'المجموع '
scores_pdf, places_pdf, distances_pdf, names = sys.argv[1:]
names = json.load(open(names))


def plain(text):
    text = re.sub('[\u200e\u200f\u202a-\u202e\u2066-\u2069]', ' ', unicodedata.normalize('NFKC', text))
    text = re.sub('\u0640', '', text)
    return re.sub(r'\s+', ' ', text).strip()


# 1. The scores: one line for each kind of bac. The code and the name stand on the first line of a programme.
latest, institute_of = {}, {}
institute = code = None
for page in subprocess.run(['pdftotext', '-layout', scores_pdf, '-'], capture_output=True, text=True, check=True).stdout.split('\f'):
    lines = [line for line in map(plain, page.split('\n')) if line]
    for at, line in enumerate(lines):
        if at + 1 < len(lines) and lines[at + 1].startswith(HEAD):
            institute = line
        found = re.match(r'^(\d{2,3}(?:\.\d+)?) (.+)$', line)
        if at < 2 or not found or re.search(r' - \d+$', line):
            continue
        bac = next(name for name in sorted(BACS, key=len, reverse=True) if found[2].startswith(name))
        rest = found[2][len(bac):].strip()
        if rest:
            code = re.match(r'^(\d{5}) ', rest)[1]
        key = (code, BACS[bac])
        assert key not in latest, key
        latest[key] = float(found[1])
        institute_of[code] = institute

# 2. The formulas and the scores of the year before, by their position on the page.
formulas, places, before, biology = {}, {}, {}, set()
code = None
for page in list(pymupdf.open(places_pdf))[1:]:
    words = [(x0, (y0 + y1) / 2, x1, y0, plain(text)) for x0, y0, x1, y1, text, *_ in page.get_text('words')]
    codes = sorted((top, text) for _, _, _, top, text in words if re.fullmatch(r'\d{5}', text))
    for x0, middle, x1, top, formula in sorted((word for word in words if re.match(r'-?FG', word[4])), key=lambda word: word[1]):
        for start, text in codes:
            if start <= top + 6:
                code = text
        line = [word for word in words if abs(word[1] - middle) < 6]
        # The formula of the business bachelor stands on two lines, and its bac and score between them.
        if 'Max' in formula:
            formula = 'FG+Max(ANG-15,0)+Max(M-12,0)'
            line = [word for word in words if -6 < word[1] - middle < 12]
        bac = ' '.join(word[4] for word in sorted((w for w in line if 165 <= w[0] <= 226), key=lambda w: (round(w[1] / 6), -w[0])))
        # (+): biology must be among the marks of the student.
        needs, bac = '+' in bac, re.sub(r'[()+]', '', bac)
        left = [word[4] for word in sorted(line) if word[2] < 80]
        key = (code, BACS[bac.strip()])
        assert key not in formulas and len(left) == 2, (key, left)
        if needs:
            biology.add(key)
        formulas[key], places[key] = formula, int(left[1])
        before[key] = 0 if left[0] == '-' else float(left[0])

missing = [key for key in latest if key not in formulas]
assert not missing, missing
# A programme has a score exactly when no place was left after the main round.
assert all((places[key] == 0) == (key in latest) for key in formulas), [key for key in formulas if (places[key] == 0) != (key in latest)][:9]

# 3. The table of distances: a triangle, one row for each governorate, in this order.
regions = ['Tunis', 'Nabeul', 'Bizerte', 'Béja', 'Jendouba', 'Zaghouan', 'Le Kef', 'Siliana', 'Kairouan', 'Sidi Bouzid', 'Kasserine',
           'Sousse', 'Monastir', 'Mahdia', 'Sfax', 'Gafsa', 'Tozeur', 'Gabès', 'Kébili', 'Médenine', 'Tataouine']
rows = collections.defaultdict(list)
for x0, y0, x1, y1, text, *_ in pymupdf.open(distances_pdf)[0].get_text('words'):
    number = re.match(r'\d+', plain(text))
    if number:
        rows[round(y0)].append((x1, int(number[0])))
distances = [[]] + [[number for _, number in sorted(rows[y], reverse=True)] for y in sorted(rows)]
assert [len(row) for row in distances] == list(range(21)), [len(row) for row in distances]


def region(code, name):
    if 'Mograne' in name:
        return 'Zaghouan'
    start = code[:2]
    if start in SHARED:
        return next(town for town in SHARED[start] if town in name or (town == 'Kébili' and 'Tataouine' not in name))
    for town, spans in REGIONS.items():
        for span in spans.split(','):
            low, _, high = span.partition('-')
            if int(low) <= int(start) <= int(high or low):
                return town


institutes, programmes = [], collections.OrderedDict()
kinds = [formula for formula, _ in collections.Counter(formulas.values()).most_common()]
fold = lambda text: re.sub(r'\W', '', text).replace('ى', 'ي').replace('إ', 'ا').replace('أ', 'ا')
french = {fold(plain(arabic)): name for arabic, name in names['french'].items()}
for key in sorted(formulas):
    code, bac = key
    arabic = plain(institute_of.get(code) or names['only_in_guide'][code])
    name = french[fold(arabic)]
    known = next((at for at, item in enumerate(institutes) if item[1] == name), None)
    if known is None:
        known = len(institutes)
        institutes.append([arabic, name, regions.index(region(code, name))])
    assert institutes[known][2] == regions.index(region(code, name)), (code, name)
    programmes.setdefault(code, [code, known, []])[2].append([bac, kinds.index(formulas[key]), round(latest.get(key, 0), 2), before[key]] + ([1] if key in biology else []))
print('{\n  "year": 2026,\n  "formulas": ' + json.dumps(kinds) + ',\n  "regions": ' + json.dumps(regions, ensure_ascii=False) + ',\n  "distances": ' + json.dumps(distances) + ',\n  "institutes": [')
print(',\n'.join('    ' + json.dumps(item, ensure_ascii=False) for item in institutes))
print('  ],\n  "programmes": [')
print(',\n'.join('    ' + json.dumps(item, separators=(',', ':')) for item in programmes.values()))
print('  ]\n}')
print(len(biology), 'with biology,', len(programmes), 'programmes', len(institutes), 'institutes', len(latest), 'scores', file=sys.stderr)
