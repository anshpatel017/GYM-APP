"""Read-only extractor: Flutter catalog -> JSON for the RN port.
Parses Dart single-quoted string / string-list literals faithfully
(handling \\' escapes). Writes catalog.json + opengym.json.
"""
import json
import re
import sys

SRC = sys.argv[1]  # exercise_catalog.dart
OGM = sys.argv[2]  # opengym_ids.dart
OUT = sys.argv[3]  # output dir


def read_string(s, i):
    quote = s[i]  # "'" or '"'
    assert quote in ("'", '"')
    i += 1
    out = []
    while s[i] != quote:
        if s[i] == '\\':
            nxt = s[i + 1]
            out.append({'n': '\n', 't': '\t', 'r': '\r'}.get(nxt, nxt))
            i += 2
        else:
            out.append(s[i])
            i += 1
    return ''.join(out), i + 1


def skip_ws_commas(s, i):
    while i < len(s) and s[i] in ' \t\r\n,':
        i += 1
    return i


def read_list(s, i):
    assert s[i] == '['
    i += 1
    items = []
    while True:
        i = skip_ws_commas(s, i)
        if s[i] == ']':
            return items, i + 1
        if s[i] in ("'", '"'):
            v, i = read_string(s, i)
            items.append(v)
        else:
            raise ValueError(f'unexpected in list at {i}: {s[i-5:i+5]!r}')


def read_ident(s, i):
    j = i
    while s[j].isalnum() or s[j] == '_':
        j += 1
    return s[i:j], j


def parse_exercise(s, i):
    # i points just after 'Exercise('
    fields = {}
    while True:
        i = skip_ws_commas(s, i)
        if s[i] == ')':
            return fields, i + 1
        key, i = read_ident(s, i)
        i = skip_ws_commas(s, i)
        assert s[i] == ':', f'expected : after {key} at {i}'
        i += 1
        i = skip_ws_commas(s, i)
        if s[i] in ("'", '"'):
            v, i = read_string(s, i)
            fields[key] = v
        elif s[i] == '[':
            v, i = read_list(s, i)
            fields[key] = v
        else:
            ident, i = read_ident(s, i)  # e.g. a const name; none expected
            fields[key] = ident


def extract_exercises(text):
    start = text.index('const List<Exercise> kExercises = [')
    start = text.index('[', start)
    out = []
    i = start + 1
    needle = 'Exercise('
    while True:
        nxt = text.find(needle, i)
        end = text.find('\n];', start)
        if nxt < 0 or nxt > end:
            break
        fields, i = parse_exercise(text, nxt + len(needle))
        out.append({
            'id': fields['id'],
            'name': fields['name'],
            'primary': fields['primary'],
            'secondary': fields.get('secondary', []),
            'equipment': fields['equipment'],
            'difficulty': fields['difficulty'],
            'art': fields['art'],
            'steps': fields.get('steps', []),
            'mode': fields.get('mode', ''),
            'aliases': fields.get('aliases', []),
            'kind': fields.get('kind', ''),
        })
    return out


def block_of(text, decl_regex):
    m = re.search(decl_regex, text)
    if not m:
        raise ValueError(f'not found: {decl_regex}')
    i = m.end()
    while text[i] not in '[{':
        i += 1
    opener = text[i]
    closer = ']' if opener == '[' else '}'
    depth = 0
    j = i
    while True:
        c = text[j]
        if c == opener:
            depth += 1
        elif c == closer:
            depth -= 1
            if depth == 0:
                return text[i:j + 1]
        j += 1


def strings_in(block):
    return re.findall(r"'([^']*)'", block)


def pairs_in(block):
    return re.findall(r"'([^']*)'\s*:\s*'([^']*)'", block)


def main():
    text = open(SRC, encoding='utf-8').read()
    exercises = extract_exercises(text)

    catalog = {
        'exercises': exercises,
        'modes': dict(pairs_in(block_of(text, r'\bkExerciseModes\s*='))),
        'stretchIds': strings_in(block_of(text, r'\bkStretchIds\s*=')),
        'warmupIds': strings_in(block_of(text, r'\bkWarmupIds\s*=')),
        'needsKit': strings_in(block_of(text, r'\bkNeedsKit\s*=')),
        'cardioExtras': strings_in(block_of(text, r'\bkCardioExtras\s*=')),
        'calisthenicsEquipment': strings_in(block_of(text, r'\bkCalisthenicsEquipment\s*=')),
        'filterMuscles': strings_in(block_of(text, r'\bkFilterMuscles\s*=')),
        'difficulties': strings_in(block_of(text, r'\bkDifficulties\s*=')),
        'equipment': strings_in(block_of(text, r'\bkEquipment\s*=')),
        'filterEquipment': strings_in(block_of(text, r'\bkFilterEquipment\s*=')),
        'tools': [
            {'id': a, 'name': b, 'desc': c}
            for a, b, c in re.findall(
                r"ToolMeta\(\s*'([^']*)',\s*'([^']*)',\s*'([^']*)'\)", text)
        ],
    }

    og_text = open(OGM, encoding='utf-8').read()
    opengym = dict(pairs_in(og_text))

    with open(OUT + '/catalog.json', 'w', encoding='utf-8') as f:
        json.dump(catalog, f, ensure_ascii=False, indent=0)
    with open(OUT + '/opengym.json', 'w', encoding='utf-8') as f:
        json.dump(opengym, f, ensure_ascii=False, indent=0)

    ids = [e['id'] for e in exercises]
    print('exercises:', len(exercises))
    print('unique ids:', len(set(ids)))
    print('modes:', len(catalog['modes']), 'tools:', len(catalog['tools']),
          'opengym:', len(opengym))
    print('equipment:', catalog['equipment'])
    print('difficulties:', catalog['difficulties'])
    print('sample:', json.dumps(exercises[0], ensure_ascii=False))


main()
