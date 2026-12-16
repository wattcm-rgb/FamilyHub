"""Re-record episodes with Gemini two-speaker TTS until the free quota runs out.

Upcoming episodes go first, then already-released ones. Finished days are listed in done.txt,
and each one is committed and pushed as soon as it is ready. Run by the gemini-voices workflow."""
import base64, datetime, glob, json, os, re, subprocess, sys, time, urllib.error, urllib.request

MODEL = 'gemini-3.1-flash-tts-preview'  # one model only, so every episode sounds the same
VOICES = {'Fiona': 'Sulafat', 'James': 'Charon'}
here = os.path.dirname(os.path.abspath(__file__))
podcast = os.path.dirname(here)
done_file = os.path.join(here, 'done.txt')
scripts = ''.join(open(f, encoding='utf-8').read() for f in sorted(glob.glob(os.path.join(podcast, 'scripts', 'batch*.txt'))))


def request_audio(day):
    """Returns (pcm, characters in the script). Raises on any failure."""
    body = re.search(rf'^=== DAY {day} \|.*?\n(.*?)(?=^=== DAY |\Z)', scripts, re.M | re.S).group(1)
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
    req = urllib.request.Request(
        f'https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent', data=payload,
        headers={'Content-Type': 'application/json', 'x-goog-api-key': os.environ['GEMINI_API_KEY']})
    cand = json.load(urllib.request.urlopen(req, timeout=900))['candidates'][0]
    pcm = b''.join(base64.b64decode(p['inlineData']['data']) for p in cand['content']['parts'] if 'inlineData' in p)
    chars = sum(map(len, lines))
    rate = chars / max(len(pcm) / 48000, 1)  # characters per second; the approved day 5 is about 14.5
    if cand.get('finishReason') != 'STOP' or not 11 <= rate <= 19:
        raise ValueError(f'audio looks cut off or padded: finish={cand.get("finishReason")}, {len(pcm) / 48000:.0f}s for {chars} chars')
    return pcm


def git(*args):
    subprocess.run(['git', *args], check=True)


def save(day, pcm):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', 'pipe:0',
                    '-b:a', '64k', os.path.join(podcast, 'audio', f'day{day:02d}.mp3')], input=pcm, check=True)
    with open(done_file, 'a') as f:
        f.write(f'{day}\n')
    subprocess.run([sys.executable, 'make-episodes.py'], cwd=podcast, check=True)
    git('add', os.path.join(podcast, 'audio'), os.path.join(podcast, 'episodes.json'), done_file)
    git('commit', '-qm', f'Podcast: day {day} re-recorded with Gemini voices')
    git('pull', '-q', '--rebase')
    git('push', '-q')


done = {int(x) for x in open(done_file).read().split()}
today = (datetime.date.today() - datetime.date(2026, 12, 13)).days + 1
pending = sorted((d for d in range(1, 31) if d not in done), key=lambda d: (d <= today, d))
print(f'{len(pending)} left: {pending}')
saved, failures = 0, 0
while pending and failures < 4:
    day = pending[0]
    try:
        pcm = request_audio(day)
    except urllib.error.HTTPError as e:
        failures += 1
        print(f'day {day}: HTTP {e.code}: {e.read().decode()[:600]}', flush=True)
        if e.code in (400, 401, 403, 404):
            sys.exit(1)  # key or model problem: fail loudly
        time.sleep(90)
    except Exception as e:
        failures += 1
        print(f'day {day}: {type(e).__name__}: {str(e)[:300]}', flush=True)
        time.sleep(30)
    else:
        save(day, pcm)
        pending.pop(0)
        saved, failures = saved + 1, 0
        print(f'day {day}: saved', flush=True)
        time.sleep(30)
print(f'::notice::Saved {saved} this run, {len(pending)} left')
if os.environ.get('GITHUB_OUTPUT'):
    open(os.environ['GITHUB_OUTPUT'], 'a').write(f'saved={saved}\n')
