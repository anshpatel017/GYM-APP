import json
import re
import sys

src, out = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()

viewW = float(re.search(r'bodyViewW\s*=\s*([\d.]+)', s).group(1))
viewH = float(re.search(r'bodyViewH\s*=\s*([\d.]+)', s).group(1))


def list_block(name):
    m = re.search(name + r'\s*=\s*\[(.*?)\n\];', s, re.DOTALL)
    return re.findall(r"r'([^']*)'", m.group(1)) if m else []


def map_block(name):
    m = re.search(name + r'\s*=\s*\{(.*?)\n\};', s, re.DOTALL)
    body = m.group(1)
    out = {}
    for km in re.finditer(r"'(\w+)'\s*:\s*\[(.*?)\]", body, re.DOTALL):
        out[km.group(1)] = re.findall(r"r'([^']*)'", km.group(2))
    return out


data = {
    'viewW': viewW,
    'viewH': viewH,
    'base': list_block('bodyBaseMain'),
    'baseLite': list_block('bodyBaseLite'),
    'fills': map_block('muscleFills'),
    'hits': map_block('muscleHits'),
}

json.dump(data, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print('viewBox', viewW, viewH)
print('base paths', len(data['base']), 'baseLite', len(data['baseLite']))
print('fills muscles', len(data['fills']), 'hits muscles', len(data['hits']))
print('fills keys', sorted(data['fills'].keys()))
print('hits keys', sorted(data['hits'].keys()))
