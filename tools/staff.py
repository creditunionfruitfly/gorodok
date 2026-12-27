"""Rebuild the villagers' and Tomsk workers' indoor and outdoor responses.

Run python tools/staff.py MODEL_DIRECTORY with piper-tts 1.9.2, onnxruntime,
numpy, scipy and FFmpeg. Place each ru_RU-NAME-medium.onnx and .onnx.json
pair from https://huggingface.co/rhasspy/piper-voices/tree/main/ru/ru_RU
in MODEL_DIRECTORY. Use --asides for quest reminders or
--gathering for the lab, study and town hearing.
Models are not bundled with the game.

Synthesized voices use individual pitches, pacing and expression settings.
Sources listed by the medium voice model cards:
- Denis and Dmitri, https://github.com/OHF-Voice/voice-datasets (CC0).
- Irina, https://github.com/RHVoice/RHVoice (dataset license unspecified).
- Natasha, SOVA TTS, http://dataset.sova.ai/SOVA-TTS/natasha
  (CC BY 4.0, https://creativecommons.org/licenses/by/4.0/).
"""
import argparse
from collections import defaultdict
import json
from pathlib import Path

import numpy as np
import onnxruntime as ort
from piper_tts import PiperVoice, SynthesisConfig
from piper_tts.config import PiperConfig
from scipy.signal import resample_poly

from speech import rate, root, sprite

# Base speaker, pitch ratio, duration ratio and variation in delivery.
PROFILES = {
    'galina':  ('irina',   .954, 1.05, .48),
    'matvei':  ('denis',   .981, 1.01, .49),
    'inna':    ('natasha', 1.056, .96, .51),
    'viktor':  ('dmitri',  .946, 1.08, .35),
    'polina':  ('irina',   1.065, .97, .49),
    'lydia':   ('natasha', .961, 1.03, .39),
    'timur':   ('denis',   1.024, .96, .46),
    'oleg':    ('dmitri',  1.01,  .95, .54),
    'kirill':  ('denis',   .934, 1.12, .36),
    'roman':   ('dmitri',  .977, 1.02, .41),
    'irina':   ('irina',   1.004, .94, .43),
    'alina':   ('natasha', 1.03, 1.04, .45),
    'lev':     ('dmitri',  .918, 1.11, .41),
    'dina':    ('irina',   1.03, 1.04, .40),
    'vera':    ('natasha', .996,  .96, .53),
    'maksim':  ('denis',   1.00, 1.04, .39),
    'tatyana': ('natasha', .936, 1.09, .44),
    'artem':   ('dmitri',  1.065, .98, .47),
    'larisa':  ('irina',   .982, 1.09, .35),
    'denis':   ('denis',   1.054, .93, .52),
}


def load_voice(directory, name):
    path = directory / f'ru_RU-{name}-medium.onnx'
    config = PiperConfig.from_dict(json.loads(path.with_suffix('.onnx.json').read_text()))
    options = ort.SessionOptions()
    options.intra_op_num_threads = 2
    options.inter_op_num_threads = 1
    session = ort.InferenceSession(str(path), sess_options=options)
    return PiperVoice(session=session, config=config)


def render(voice, profile, kind, text):
    _, pitch, duration, variation = profile
    # Slow down for the object lesson. Keep the stress marks so that eSpeak
    # distinguishes imperatives like заходи́те from indicative захо́дите.
    duration *= {'hello': 1, 'again': .98, 'tip': 1.065, 'walk': 1.02}[kind]
    cfg = SynthesisConfig(length_scale=pitch * duration, noise_scale=variation,
                          noise_w_scale=.26, sentence_silence=.14)
    # Give the built-in dictionary precedence for common silent consonants.
    for word in ('Здра́вствуйте', 'чу́вствуете', 'Чу́вствуете', 'ле́гче', 'пожа́луйста'):
        text = text.replace(word, word.replace('́', ''))
    samples = np.concatenate([chunk.audio_float_array
                              for chunk in voice.synthesize(text, syn_config=cfg)])
    return resample_poly(samples, rate, round(voice.config.sample_rate * pitch))


def main(directory):
    staff = json.loads((root / 'src/data/staff.json').read_text())
    if PROFILES.keys() != staff.keys():
        raise ValueError('Check profiles for ' + str(PROFILES.keys() ^ staff.keys()))
    banks = defaultdict(list)
    ort.set_seed(37)
    for base in sorted({profile[0] for profile in PROFILES.values()}):
        voice = load_voice(directory, base)
        for key, person in staff.items():
            if PROFILES[key][0] != base:
                continue
            for kind in ('hello', 'again', 'tip', 'walk'):
                if kind == 'walk' and 'walk' not in person:
                    continue
                line = person[kind]
                clip = render(voice, PROFILES[key], kind, line['ru'])
                banks[line['audioBank']].append((line['clipKey'], clip))
            print(key, flush=True)
        del voice
    for name, clips in banks.items():
        sprite(name, clips)


def asides(directory):
    # These eight cues use Piper substitutes for the primary cast voices.
    # Maria uses formal вы until the outing at the lake in chapter two.
    roles = [
        ('maria', ('natasha', 1.02, 1.07, .52),
         ('bottle', 'shop', 'kettle', 'mail', 'shore', 'meeting')),
        ('yuri', ('denis', .93, 1.02, .49), ('pump',)),
        ('nina', ('irina', 1.10, 1.11, .48), ('greenhouse',)),
    ]
    lines = json.loads((root / 'src/data/asides.json').read_text())
    clips = []
    ort.set_seed(79)
    for name, profile, keys in roles:
        voice = load_voice(directory, profile[0])
        for key in keys:
            line = lines.pop(key)
            clip = render(voice, profile, 'hello', line['ru'])
            clips.append((line['clipKey'], clip))
        print(name, flush=True)
        del voice
    if lines:
        raise ValueError('Check speakers for ' + str(lines.keys()))
    sprite('staff_asides', clips)


def gathering(directory):
    # Alternate Piper performances for the lab, study and public hearing.
    # Use the same tunings as the reminders for recurring characters.
    profiles = {
        'maria': ('natasha', 1.02, 1.07, .52),
        'sergey': ('denis', .89, 1.10, .37),
        'elena': ('irina', 1.04, 1.01, .39),
        'ivan': ('denis', 1.015, .95, .55),
        'olga': ('irina', 1.01, 1.13, .42),
        'pavel': ('denis', .84, 1.05, .35),
        'nina': ('irina', 1.10, 1.11, .48),
        'sveta': ('irina', .985, .98, .40),
        'yuri': ('denis', .93, 1.02, .49),
        'anya': ('natasha', 1.055, .97, .54),
        'boris': ('denis', .954, 1.08, .39),
    }
    lines = json.loads((root / 'src/data/gathering.json').read_text())
    clips = []
    ort.set_seed(83)
    for base in sorted({profile[0] for profile in profiles.values()}):
        voice = load_voice(directory, base)
        for name, profile in profiles.items():
            if profile[0] != base:
                continue
            keys = [name] + {
                'maria': ['mariaBunker', 'mariaReturn'],
                'sergey': ['sergeyBunker', 'sergeyReturn', 'sergeyStudy'],
                'elena': ['elenaLab'],
            }.get(name, [])
            for key in keys:
                line = lines.pop(key)
                clip = render(voice, profile, 'hello', line['ru'])
                clips.append((line['clipKey'], clip))
            print(name, flush=True)
        del voice
    if lines:
        raise ValueError('Check speakers for ' + str(lines.keys()))
    sprite('staff_gathering', clips)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    scope = parser.add_mutually_exclusive_group()
    scope.add_argument('--asides', action='store_true')
    scope.add_argument('--gathering', action='store_true')
    args = parser.parse_args()
    if args.gathering:
        gathering(args.directory)
    elif args.asides:
        asides(args.directory)
    else:
        main(args.directory)
