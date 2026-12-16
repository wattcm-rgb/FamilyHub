"""Render one episode with Gemini two-speaker TTS. Usage: python3 render.py <day>"""
import base64, glob, json, os, re, subprocess, sys, time, urllib.error, urllib.request

MODELS = ['gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts']  # both listed as free of charge
VOICES = {'Fiona': 'Sulafat', 'James': 'Charon'}
day = int(sys.argv[1])
here = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(here, 'out')
os.makedirs(out, exist_ok=True)

text = ''.join(open(f, encoding='utf-8').read() for f in sorted(glob.glob(os.path.join(here, '..', 'scripts', 'batch*.txt'))))
body = re.search(rf'^=== DAY {day} \|.*?\n(.*?)(?=^=== DAY |\Z)', text, re.M | re.S).group(1)
lines = [('Fiona' if l[0] == 'F' else 'James') + ': ' + l[3:].strip() for l in body.splitlines() if l[:3] in ('F: ', 'J: ')]
prompt = ('TTS the following podcast conversation between Fiona and James. Both are British, with natural '
          'British English accents. They are relaxed, warm and curious, like two friends chatting over coffee, '
          'at an unhurried pace.\n\n' + '\n'.join(lines))
payload = json.dumps({
    'contents': [{'parts': [{'text': prompt}]}],
    'generationConfig': {
        'responseModalities': ['AUDIO'],
        'speechConfig': {'multiSpeakerVoiceConfig': {'speakerVoiceConfigs': [
            {'speaker': s, 'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': v}}} for s, v in VOICES.items()]}},
    },
}).encode()

log = []
for model in MODELS:
    for attempt in range(3):
        req = urllib.request.Request(
            f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent', data=payload,
            headers={'Content-Type': 'application/json', 'x-goog-api-key': os.environ['GEMINI_API_KEY']})
        try:
            res = json.load(urllib.request.urlopen(req, timeout=600))
            cand = res['candidates'][0]
            pcm = b''.join(base64.b64decode(p['inlineData']['data']) for p in cand['content']['parts'] if 'inlineData' in p)
            if not pcm:
                raise ValueError('no audio returned')
        except urllib.error.HTTPError as e:
            log.append(f'{model}: HTTP {e.code}: {e.read().decode()[:600]}')
            if e.code < 500:
                break
        except Exception as e:
            log.append(f'{model}: {type(e).__name__}: {str(e)[:300]}')
        else:
            mp3 = os.path.join(out, f'day{day:02d}.mp3')
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', 'pipe:0',
                            '-b:a', '64k', mp3], input=pcm, check=True)
            log.append(f'{model}: OK, {len(pcm) / 48000:.0f} seconds, finish={cand.get("finishReason")}')
            open(os.path.join(out, 'log.txt'), 'w').write('\n'.join(log) + '\n')
            sys.exit(0)
        time.sleep(30)
open(os.path.join(out, 'log.txt'), 'w').write('\n'.join(log) + '\n')
sys.exit(1)
