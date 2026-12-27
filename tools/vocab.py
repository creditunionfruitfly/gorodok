"""Compile the hand-accented Russian curriculum into stable, banked game data.

Edit vocab.txt in place. Moving a line changes its IDs, so regenerate the audio
sprites and migrate saved word IDs if the order of the source ever changes.
Each topic spans 15 items and each audio bank 5 topics. The first 1,050 entries
are ordered by chapter. Additional districts use one bank each and can assign
three chapter levels per topic, one for each row of five consecutive words.
Russian ё carries its own stress. Single-vowel words need no accent.
"""
import json
from collections import Counter
from pathlib import Path
import re
import unicodedata as ud

BASE = Path(__file__).resolve().parent
ACUTE = '\u0301'
VOWELS = "аеёиоуыэюя"
WASTES = {'Пластик', 'Металл', 'Бумага', 'Стекло', 'Органика'}
ZONES = {'park', 'market', 'lane', 'station', 'workshop', 'lake', 'center', 'forest', 'home', 'tomsk'}


def clean(ru):
    return ud.normalize('NFC', ru).replace(ACUTE, '')


def check(ru):
    for word in re.findall('[а-яё'+ACUTE+']+', ru.lower()):
        if word.count(ACUTE) + word.count('ё') > 1:
            raise ValueError(f'multiple stress marks in {word}')
        if ACUTE in word and word[word.index(ACUTE)-1] not in VOWELS:
            raise ValueError(f'bad stress mark in {word}')
        if sum(c in VOWELS for c in word) > 1 and ACUTE not in word and 'ё' not in word:
            raise ValueError(f'unmarked stress in {word}')


def compile_curriculum():
    entries, seen = [], {}
    topics = Counter()
    for line in (BASE/'vocab.txt').read_text(encoding='utf-8').splitlines():
        if line.startswith('@'):
            _, stage, zone, topic = line.split(' ', 3)
            levels = [int(value) for value in stage.split(',')]
            assert len(levels) in (1,3) and all(1<=level<=7 for level in levels)
            assert sorted(levels) == levels, topic
            assert zone in ZONES
        elif line.strip():
            assert len(line.split('|')) == 5, topic
            level = levels[0] if len(levels)==1 else levels[topics[(zone,topic)]//5]
            for field in line.split('|'):
                ru, en = field.strip().split(':')
                plain = clean(ru)
                check(ru)
                assert re.fullmatch('[а-яё-]+', plain), plain
                assert en.strip() and en.strip() == en, field
                assert plain.replace('ё', 'е') not in seen, (plain, topic, seen.get(plain.replace('ё','е')))
                seen[plain.replace('ё','е')] = topic
                topics[(zone, topic)] += 1
                n = len(entries)
                if n < 1050:
                    assert level == 1+n//150, (n, topic, level)
                elif n < 1200:
                    assert zone == ('home' if n < 1125 else 'tomsk'), (n, zone)
                key = f'w{n+1:04d}'
                entries.append(dict(wordId=key, ru=ru, plain=plain, en=en,
                                    level=level, zoneId=zone, topic=topic,
                                    audioBank=f'zone_{n//75:02d}', clipKey=key))
    for k, size in topics.items():
        assert size == 15, (k,size)
    assert len(entries) == 1275
    for level in range(1,8):
        assert {e['zoneId'] for e in entries if e['level']==level} == ZONES, level
    by_name = {e['plain']: e for e in entries}
    for line in (BASE/'vocab-forms.txt').read_text(encoding='utf-8').splitlines():
        if not line.strip():
            continue
        name,waste,ru1,en1,ru2,en2 = line.split('|')
        entry = by_name[name]
        assert 'forms' not in entry
        check(ru1)
        check(ru2)
        if waste:
            assert waste in WASTES, waste
            entry['waste'] = waste
        entry['forms'] = dict(inspect=dict(ru=ru1,en=en1),action=dict(ru=ru2,en=en2))
    return entries


if __name__ == '__main__':
    words=compile_curriculum()
    out = BASE.parent/'src'/'data'/'vocab.json'
    out.write_text('[\n'+',\n'.join('  '+json.dumps(w,ensure_ascii=False) for w in words)+'\n]\n', encoding='utf-8')
    print(len(words), 'words,', sum('forms' in w for w in words), 'case pairs')
