"""Render the 1,275 word guide and both case examples into padded audio sprites.
Needs piper-tts, FFmpeg, numpy, scipy. Give the path to the Russian Irina ONNX file.
Use --bank zone_14 --bank zone_15 to rebuild just the two expansion banks.
Use --cast with a directory containing a WAV for each character and script.json.
"""
import argparse, json, subprocess, os
from pathlib import Path
import numpy as np
from scipy.signal import resample_poly
from scipy.io import wavfile
from collections import defaultdict
root=Path(__file__).resolve().parents[1]
dest=root/'public/audio'
rate=24000
def sprite(name,clips):
    keys={};audio=[np.zeros(2400)];start=2400
    for key,x in clips:
        x=np.asarray(x,dtype=np.float32)
        peak=np.abs(x).max()
        assert peak>1e-5 and np.isfinite(peak),key
        loc=np.where(np.abs(x)>peak*.004)[0]
        x=x[max(0,loc[0]-1200):loc[-1]+2400]
        assert len(x)>1800,key
        x=x/peak*.79
        x[:72]*=np.linspace(0,1,72)
        x[-120:]*=np.linspace(1,0,120)
        x=np.pad(x,(720,1200))
        keys[key]=[round(start/24,2),round(len(x)/24,2)]
        audio.extend([x,np.zeros(2400)]);start+=len(x)+2400
    out=dest/name
    data=np.concatenate(audio).astype('<f4').tobytes()
    chain='highpass=f=80,acompressor=threshold=0.15:ratio=2:attack=5:release=80,loudnorm=I=-16:LRA=7:TP=-2,aresample=24000'
    mastered=subprocess.check_output(['ffmpeg','-loglevel','error','-f','f32le','-ar','24000','-ac','1','-i','-','-af',chain,'-f','f32le','-'],input=data)
    args=['ffmpeg','-loglevel','error','-y','-f','f32le','-ar','24000','-ac','1','-i','-']
    for ext,codec,br in [('ogg','libopus',32),('webm','libopus',32),('m4a','aac',48)]:
        args.extend(['-ar','24000','-c:a',codec,'-b:a',str(br)+'k'])
        if ext=='webm':args.extend(['-frame_duration','5'])
        args.append(str(out)+'.'+ext)
    subprocess.run(args,input=mastered,check=True)
    out.with_suffix('.json').write_text(json.dumps({'sprite':keys},indent=1))
    print(name,len(keys),round(start/rate,1),flush=True)
def vocab(model, only=None):
    import onnxruntime as ort
    from piper_tts import PiperVoice, SynthesisConfig
    from piper_tts.config import PiperConfig
    opts=ort.SessionOptions();opts.intra_op_num_threads=2;opts.inter_op_num_threads=1
    v=PiperVoice(session=ort.InferenceSession(model,sess_options=opts),config=PiperConfig.from_dict(json.loads(Path(model+'.json').read_text())))
    def render(text):
        cfg=SynthesisConfig(length_scale=1.1,noise_scale=.36,noise_w_scale=.23)
        a=np.concatenate([c.audio_float_array for c in v.synthesize(text.replace('́',''),syn_config=cfg)])
        return resample_poly(a,320,294)
    banks=defaultdict(list)
    data=json.loads((root/'src/data/vocab.json').read_text())
    for w in data:banks[w['audioBank']].append((w['clipKey'],w['plain']+'.'))
    for w in data:
        for k,x in w.get('forms',{}).items():banks['zone_'+k].append((w['wordId'],x['ru']))
    if only and not set(only) <= banks.keys():
        raise ValueError('Unknown banks: ' + ', '.join(sorted(set(only)-banks.keys())))
    for name,b in banks.items():
        if only and name not in only:continue
        sprite(name,[(key,render(text)) for key,text in b])
def cast(path):
    for name,cues in json.loads((path/'script.json').read_text()).items():
        file=path/(name+'.wav')
        if not file.exists():continue
        r,x=wavfile.read(file)
        a=resample_poly(x.astype(float).mean(axis=1) if x.ndim>1 else x.astype(float),rate,r)
        clips=[]
        for k,c in enumerate(cues):
            start,end=c['window']
            clips.append((c['clipKey'],a[round(start*rate):round(end*rate)]))
        sprite('npc_'+name,clips)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--model');p.add_argument('--cast',type=Path)
    p.add_argument('--bank',action='append',help='Limit vocabulary rendering to this bank. Repeat as needed.')
    a=p.parse_args()
    if a.model:vocab(a.model,a.bank)
    if a.cast:cast(a.cast)
