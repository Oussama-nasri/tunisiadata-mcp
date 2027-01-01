"""Makes src/data/business.json: how many listed businesses of each kind have a website of their own, by governorate.

    python -m venv v && v/bin/pip install pyarrow tldextract
    v/bin/python scripts/build-business.py 2026-12-16.0 tunisia.parquet src/data/business.json

It reads the places of Overture Maps (https://docs.overturemaps.org/guides/places/) straight from their public bucket,
only the parts that touch Tunisia, and keeps a copy in the second argument. Only counts leave this script: no name of a
business, no phone, no address.

Counted: places in Tunisia, with a confidence of 0.5 or more, one for each Facebook page.
Left out: branches of a chain, a network or an ordering service, that is, 5 places or more that give the same website.
Own website: an address that is not a page on a social network, a map, a directory or a booking site.
Site builder: a free address below the name of the builder, such as shop.wixsite.com.
"""
import json, math, re, sys
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlparse
import pyarrow as pa, pyarrow.compute as pc, pyarrow.fs as fs, pyarrow.parquet as pq, tldextract

release, copy, target = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3])
DATA = Path(__file__).parent.parent / 'src/data'
WEST, EAST, SOUTH, NORTH = 7.4, 11.7, 30.2, 37.6
SURE, CHAIN = 0.5, 5
PAGES = set('''facebook.com fb.com fb.me m.me instagram.com goo.gl g.co g.page google.com google.tn google.fr share.google youtube.com youtu.be tiktok.com
linktr.ee linkedin.com twitter.com x.com wa.me whatsapp.com t.me bit.ly tinyurl.com forms.gle apple.com pinterest.com pinterest.fr behance.net dribbble.com
yahoo.fr yahoo.com gmail.com hotmail.com hotmail.fr outlook.com booking.com airbnb.fr airbnb.com tripadvisor.fr tripadvisor.com wikipedia.org med.tn tayara.tn
jumia.com.tn jumia.tn soundcloud.com spotify.com snapchat.com threads.net foursquare.com glovoapp.com heyzine.com msha.ke beacons.ai linkin.bio taplink.cc
taplink.ws calameo.com issuu.com flickr.com imdb.com mubawab.tn vimeo.com ordernow.tn take.app topindex.tn biginfo.tn tunisiabusiness.tn goafricaonline.com'''.split())
BUILDERS = set('''sites.google.com business.site e-monsite.com wix.com skyrock.com webs.com ueniweb.com negocio.site unblog.fr odoo.com converty.shop
godaddysites.com centerblog.net blog4ever.com forumactif.com simdif.com simplesite.com nicepage.io 8b.io site123.me tumblr.com over-blog.com jimdo.com'''.split())
suffixes = tldextract.TLDExtract(suffix_list_urls=(), include_psl_private_domains=True)
public = tldextract.TLDExtract(suffix_list_urls=())


def fetch():
    bucket = fs.S3FileSystem(anonymous=True, region='us-west-2')
    root = f'overturemaps-us-west-2/release/{release}/theme=places/type=place'
    files = [one.path for one in bucket.get_file_info(fs.FileSelector(root)) if one.path.endswith('.parquet')]

    def parts(path):
        meta = pq.ParquetFile(bucket.open_input_file(path)).metadata
        names = [meta.row_group(0).column(i).path_in_schema for i in range(meta.num_columns)]
        edge = lambda group, name: meta.row_group(group).column(names.index(f'bbox.{name}')).statistics
        return [(path, g) for g in range(meta.num_row_groups) if edge(g, 'xmin').min <= EAST and edge(g, 'xmax').max >= WEST and edge(g, 'ymin').min <= NORTH and edge(g, 'ymax').max >= SOUTH]

    def read(part):
        table = pq.ParquetFile(bucket.open_input_file(part[0])).read_row_group(part[1], columns=['id', 'confidence', 'websites', 'socials', 'addresses', 'taxonomy', 'bbox'])
        box = table['bbox'].combine_chunks()
        x, y = pc.struct_field(box, 'xmin'), pc.struct_field(box, 'ymin')
        return table.filter(pc.and_(pc.and_(pc.greater_equal(x, WEST), pc.less_equal(x, EAST)), pc.and_(pc.greater_equal(y, SOUTH), pc.less_equal(y, NORTH))))

    with ThreadPoolExecutor(4) as pool:
        found = [part for some in pool.map(parts, files) for part in some]
        pq.write_table(pa.concat_tables(pool.map(read, found)), copy)


def site(url):
    """('own' | 'builder' | 'page' | None, host)"""
    url = url.strip()
    try: host = (urlparse(url if '://' in url else f'http://{url}').hostname or '').lower()
    except ValueError: return None, ''
    host = re.sub(r'^(www\d?|m)\.', '', host)
    plain = public(host)
    if not plain.suffix or not plain.domain or not re.fullmatch(r'[a-z0-9.-]+', host): return None, ''
    under = {'.'.join(host.split('.')[i:]) for i in range(host.count('.') + 1)}
    if under & BUILDERS: return 'builder', host
    if under & PAGES: return 'page', host
    return ('builder' if suffixes(host).suffix != plain.suffix else 'own'), host


if not copy.exists(): fetch()
kinds = json.loads((DATA / 'business-kinds.json').read_text())
kind_of = {name: kind for kind, one in kinds.items() for name in one['from']}
spots = [(math.radians(p[2]), math.radians(p[3]), g['fr']) for g in json.loads((DATA / 'places.json').read_text()) for c in g['cities'] for p in c['imadas']]
best = {}
for row in pq.read_table(copy).to_pylist():
    if not row['addresses'] or row['addresses'][0]['country'] != 'TN' or (row['confidence'] or 0) < SURE: continue
    found = [site(url) for url in row['websites'] or []]
    rank, host = max(((['page', 'builder', 'own'].index(kind) + 1, host) for kind, host in found if kind), default=(0, ''), key=lambda one: one[0])
    page = (row['socials'] or [row['id']])[0]
    if page not in best or rank > best[page][0]: best[page] = (rank, host, row)
branches = Counter(host for rank, host, _ in best.values() if rank == 3)
counts, total, left, unknown = defaultdict(lambda: defaultdict(lambda: [0, 0, 0])), defaultdict(lambda: [0, 0, 0]), 0, set()
for rank, host, row in best.values():
    kind = kind_of.get((row['taxonomy'] or {}).get('primary'))
    if not kind: continue
    if rank == 3 and branches[host] >= CHAIN: left += 1; continue
    lat, lon = math.radians(row['bbox']['ymin']), math.radians(row['bbox']['xmin'])
    where = min(spots, key=lambda s: (s[0] - lat) ** 2 + ((s[1] - lon) * math.cos(lat)) ** 2)[2]
    for cell in (counts[kind][where], total[where]): cell[0] += 1; cell[1] += rank == 3; cell[2] += rank == 2
lines = ',\n'.join(f'    {json.dumps(kind)}: {json.dumps(dict(sorted(counts[kind].items())), ensure_ascii=False)}' for kind in kinds)
target.write_text(f'{{\n  "release": "{release[:10]}",\n  "chain_branches_left_out": {left},\n  "kinds": {{\n{lines}\n  }}\n}}\n')
for kind in sorted(kinds, key=lambda k: -sum(c[1] for c in counts[k].values()) / sum(c[0] for c in counts[k].values())):
    n, own, free = (sum(c[i] for c in counts[kind].values()) for i in range(3))
    print(f'{own / n:5.0%} {free / n:4.0%} {n:5} {kind}')
n = [sum(c[i] for c in total.values()) for i in range(3)]; print(n, n[1] / n[0], 'left out', left)
print({g: (c[0], round(100 * c[1] / c[0])) for g, c in sorted(total.items(), key=lambda x: -x[1][0])})
