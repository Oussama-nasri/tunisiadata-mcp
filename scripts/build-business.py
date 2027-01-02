"""Counts how many listed businesses of each kind in Tunisia have a website of their own, by governorate.

    python -m venv v && v/bin/pip install -r scripts/business-requirements.txt
    v/bin/python scripts/build-business.py one 2026-12-16.0 tunisia.parquet src/data/business.json
    v/bin/python scripts/build-business.py track memory/business.json

`one` counts one release, for the copy inside the server. `track` is what GitHub runs every week
(.github/workflows/business.yml): it adds each new release to the branch "memory", about one a month.

It reads the places of Overture Maps (https://docs.overturemaps.org/guides/places/) straight from their public bucket,
only the parts that touch Tunisia. Only counts leave this script: no name of a business, no phone, no address.

Counted: places in Tunisia, with a confidence of 0.5 or more, one for each Facebook page.
Left out of the website counts (but not of `towns`, where a branch is a competitor too): branches of a chain, a network or an ordering service, that is, 5 places or more that give the same website.
Own website: an address that is not a page on a social network, a map, a directory or a booking site.
Site builder: a free address below the name of the builder, such as shop.wixsite.com.

The list grows every month, and new pages rarely have a website, so the share can fall while nobody lost one. That is
why `track` also follows the businesses that are in both releases: how many had a website, and how many have one now.
"""
import json, math, re, sys, tempfile
from collections import Counter, defaultdict
from datetime import date
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlparse
import pyarrow as pa, pyarrow.compute as pc, pyarrow.fs as fs, pyarrow.parquet as pq, tldextract

DATA = Path(__file__).parent.parent / 'src/data'
WEST, EAST, SOUTH, NORTH = 7.4, 11.7, 30.2, 37.6
SURE, CHAIN = 0.5, 5
BUCKET = 'overturemaps-us-west-2/release'
PAGES = set('''facebook.com fb.com fb.me m.me instagram.com goo.gl g.co g.page google.com google.tn google.fr share.google youtube.com youtu.be tiktok.com
linktr.ee linkedin.com twitter.com x.com wa.me whatsapp.com t.me bit.ly tinyurl.com forms.gle apple.com pinterest.com pinterest.fr behance.net dribbble.com
yahoo.fr yahoo.com gmail.com hotmail.com hotmail.fr outlook.com booking.com airbnb.fr airbnb.com tripadvisor.fr tripadvisor.com wikipedia.org med.tn tayara.tn
jumia.com.tn jumia.tn soundcloud.com spotify.com snapchat.com threads.net foursquare.com glovoapp.com heyzine.com msha.ke beacons.ai linkin.bio taplink.cc
taplink.ws calameo.com issuu.com flickr.com imdb.com mubawab.tn vimeo.com ordernow.tn take.app topindex.tn biginfo.tn tunisiabusiness.tn goafricaonline.com'''.split())
BUILDERS = set('''sites.google.com business.site e-monsite.com wix.com skyrock.com webs.com ueniweb.com negocio.site unblog.fr odoo.com converty.shop
godaddysites.com centerblog.net blog4ever.com forumactif.com simdif.com simplesite.com nicepage.io 8b.io site123.me tumblr.com over-blog.com jimdo.com'''.split())
suffixes = tldextract.TLDExtract(suffix_list_urls=(), include_psl_private_domains=True)
public = tldextract.TLDExtract(suffix_list_urls=())


def open_bucket(): return fs.S3FileSystem(anonymous=True, region='us-west-2')


def fetch(release, copy):
    bucket = open_bucket()
    root = f'{BUCKET}/{release}/theme=places/type=place'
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


KINDS = json.loads((DATA / 'business-kinds.json').read_text())
KIND_OF = {name: kind for kind, one in KINDS.items() for name in one['from']}
SPOTS = [(math.radians(p[2]), math.radians(p[3]), g['fr'], c['fr']) for g in json.loads((DATA / 'places.json').read_text()) for c in g['cities'] for p in c['imadas']]


def businesses(copy):
    """{id: (kind, governorate, 3 own website | 2 site builder | 1 page | 0 nothing)}, how many branches were left out,
    and how many of each kind are in each town, branches included."""
    best = {}
    for row in pq.read_table(copy).to_pylist():
        if not row['addresses'] or row['addresses'][0]['country'] != 'TN' or (row['confidence'] or 0) < SURE: continue
        found = [site(url) for url in row['websites'] or []]
        rank, host = max(((['page', 'builder', 'own'].index(kind) + 1, host) for kind, host in found if kind), default=(0, ''), key=lambda one: one[0])
        page = (row['socials'] or [row['id']])[0]
        if page not in best or rank > best[page][0]: best[page] = (rank, host, row)
    branches = Counter(host for rank, host, _ in best.values() if rank == 3)
    kept, left, towns = {}, 0, defaultdict(lambda: defaultdict(Counter))
    for rank, host, row in best.values():
        kind = KIND_OF.get((row['taxonomy'] or {}).get('primary'))
        if not kind: continue
        lat, lon = math.radians(row['bbox']['ymin']), math.radians(row['bbox']['xmin'])
        where, town = min(SPOTS, key=lambda s: (s[0] - lat) ** 2 + ((s[1] - lon) * math.cos(lat)) ** 2)[2:]
        towns[where][town][kind] += 1
        if rank == 3 and branches[host] >= CHAIN: left += 1
        else: kept[row['id']] = (kind, where, rank)
    return kept, left, towns


def count(release, kept, left, towns):
    cells = {kind: defaultdict(lambda: [0, 0, 0]) for kind in KINDS}
    for kind, where, rank in kept.values():
        cell = cells[kind][where]
        cell[0] += 1; cell[1] += rank == 3; cell[2] += rank == 2
    return {'release': release[:10], 'chain_branches_left_out': left, 'kinds': {kind: dict(sorted(one.items())) for kind, one in cells.items()},
            'towns': {where: {town: dict(sorted(kinds.items())) for town, kinds in sorted(one.items())} for where, one in sorted(towns.items())}}


def month(counted, since, before, now):
    """One line of the history: [listed, own, builder] by kind, and [in both, had a website, has one] for the same businesses."""
    same = None
    if before is not None:
        kinds = {kind: [0, 0, 0] for kind in KINDS}
        for key in before.keys() & now.keys():
            cell = kinds[now[key][0]]
            cell[0] += 1; cell[1] += before[key][2] == 3; cell[2] += now[key][2] == 3
        same = {'since': since[:10], 'kinds': kinds}
    return {'release': counted['release'], 'kinds': {kind: [sum(cell[i] for cell in one.values()) for i in range(3)] for kind, one in counted['kinds'].items()}, 'same': same}


def text(value, deep):
    """JSON with one line for each entry down to a depth, so that a change is easy to read."""
    if deep and isinstance(value, dict) and value: return '{\n' + ',\n'.join(f'{json.dumps(k)}: {text(v, deep - 1)}' for k, v in value.items()) + '\n}'
    if deep and isinstance(value, list) and value: return '[\n' + ',\n'.join(text(v, deep - 1) for v in value) + '\n]'
    return json.dumps(value, ensure_ascii=False)


def track(target):
    saved = json.loads(target.read_text())
    there = sorted(one.base_name for one in open_bucket().get_file_info(fs.FileSelector(BUCKET)) if re.fullmatch(r'20\d\d-\d\d-\d\d\.\d+', one.base_name))
    if not there: raise SystemExit('::error::No release in the bucket of Overture Maps')
    done = saved['months'][-1]['release'] if saved['months'] else ''
    new = [one for one in there if one[:10] > done]
    with tempfile.TemporaryDirectory() as folder:
        seen = {}
        def get(release):
            if release not in seen:
                copy = Path(folder) / f'{release}.parquet'
                fetch(release, copy)
                seen[release] = businesses(copy)
            return seen[release]
        for release in new:
            last = saved['months'][-1]['release'] if saved['months'] else None
            since = next((one for one in reversed(there) if one[:10] == last), None)
            kept, left, towns = get(release)
            if last:
                was = sum(one[0] for one in saved['months'][-1]['kinds'].values())
                # A jump like this means that Overture changed its categories or its sources, not that Tunisia changed.
                if not 0.75 <= len(kept) / was <= 1.35: raise SystemExit(f'::error::{release} lists {len(kept)} businesses, {last} had {was}. Look at it by hand; nothing was saved.')
            counted = count(release, kept, left, towns)
            saved['months'].append(month(counted, since, get(since)[0] if since else None, kept))
            saved['latest'] = counted
            print(f'{release}: {len(kept)} businesses, compared with {since}')
    saved['checked'] = date.today().isoformat()
    target.write_text('{\n' + f'"checked": "{saved["checked"]}",\n"latest": {text(saved["latest"], 2)},\n"months": {text(saved["months"], 1)}\n' + '}\n')
    newest = saved['months'][-1]['release']
    print(f'{len(new)} new, the newest is {newest}')
    if (date.today() - date.fromisoformat(newest)).days > 80: raise SystemExit(f'::error::No new release since {newest}')


if __name__ == '__main__':
    if sys.argv[1] == 'track': track(Path(sys.argv[2]))
    else:
        release, copy, target = sys.argv[2], Path(sys.argv[3]), Path(sys.argv[4])
        if not copy.exists(): fetch(release, copy)
        target.write_text(text(count(release, *businesses(copy)), 2) + '\n')
