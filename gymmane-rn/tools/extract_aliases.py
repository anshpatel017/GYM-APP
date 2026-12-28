import json
import sys

src, out = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()
i = s.index('kExerciseAliases')
i = s.index('{', i)


def read_string(s, i):
    q = s[i]
    i += 1
    o = []
    while s[i] != q:
        if s[i] == '\\':
            o.append({'n': '\n', 't': '\t', 'r': '\r'}.get(s[i + 1], s[i + 1]))
            i += 2
        else:
            o.append(s[i])
            i += 1
    return ''.join(o), i + 1


def skip(s, i):
    while s[i] in ' \t\r\n,':
        i += 1
    return i


def read_list(s, i):
    i += 1
    items = []
    while True:
        i = skip(s, i)
        if s[i] == ']':
            return items, i + 1
        v, i = read_string(s, i)
        items.append(v)


res = {}
i += 1
while True:
    i = skip(s, i)
    if s[i] == '}':
        break
    k, i = read_string(s, i)
    i = skip(s, i)
    assert s[i] == ':'
    i += 1
    i = skip(s, i)
    v, i = read_list(s, i)
    res[k] = v

json.dump(res, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print('aliases:', len(res), 'sample:', list(res.items())[0])
