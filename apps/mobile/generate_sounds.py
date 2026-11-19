import wave
import math
import struct
import os

sample_rate = 44100

def create_wave_file(filename, samples):
    with wave.open(filename, 'w') as wav_file:
        nchannels = 1
        sampwidth = 2
        nframes = len(samples)
        wav_file.setparams((nchannels, sampwidth, sample_rate, nframes, 'NONE', 'not compressed'))
        
        for sample in samples:
            # clamp sample between -1.0 and 1.0
            s = max(-1.0, min(1.0, sample))
            int_sample = int(s * 32767.0)
            wav_file.writeframes(struct.pack('<h', int_sample))

def generate_click():
    # Crisp modern UI bubble / gentle tap
    duration = 0.06 # 60 ms
    total_samples = int(sample_rate * duration)
    samples = []
    
    for i in range(total_samples):
        t = i / sample_rate
        # Frequency sweep from 1400Hz down to 600Hz
        freq = 1400.0 - (800.0 * (i / total_samples))
        # Exponential decay envelope
        env = math.exp(-t * 60.0)
        
        sample = math.sin(2.0 * math.pi * freq * t) * env * 0.7
        samples.append(sample)
    return samples

def generate_notification():
    # Warm, elegant dual-tone chime (G5 to C6: 784Hz to 1046.5Hz)
    duration = 0.35 # 350 ms
    total_samples = int(sample_rate * duration)
    samples = []
    
    for i in range(total_samples):
        t = i / sample_rate
        
        # Tone 1: 784 Hz (G5) starts at t=0
        env1 = math.exp(-t * 14.0) if t >= 0 else 0
        tone1 = (math.sin(2.0 * math.pi * 783.99 * t) + 0.3 * math.sin(2.0 * math.pi * 1567.98 * t)) * env1
        
        # Tone 2: 1046.5 Hz (C6) starts at t=0.08s
        t2 = t - 0.08
        env2 = math.exp(-t2 * 12.0) if t2 >= 0 else 0
        tone2 = (math.sin(2.0 * math.pi * 1046.50 * t2) + 0.25 * math.sin(2.0 * math.pi * 2093.00 * t2)) * env2
        
        sample = (tone1 * 0.45 + tone2 * 0.55) * 0.75
        samples.append(sample)
    return samples

def generate_success():
    # Uplifting, positive 3-note ascending marimba/harp chime (C5 -> E5 -> G5)
    duration = 0.55 # 550 ms
    total_samples = int(sample_rate * duration)
    samples = []
    
    tones = [
        (0.00, 523.25), # C5
        (0.09, 659.25), # E5
        (0.18, 783.99), # G5
        (0.27, 1046.50),# C6
    ]
    
    for i in range(total_samples):
        t = i / sample_rate
        sample_sum = 0.0
        
        for start_t, freq in tones:
            delta = t - start_t
            if delta >= 0:
                env = math.exp(-delta * 9.0)
                # fundamental + soft 2nd harmonic
                tone = (math.sin(2.0 * math.pi * freq * delta) + 0.25 * math.sin(2.0 * math.pi * freq * 2 * delta)) * env
                sample_sum += tone * 0.35
                
        samples.append(sample_sum * 0.8)
    return samples

def generate_error():
    # Subtle, polite warm rejection double-tone (400Hz -> 300Hz)
    duration = 0.25
    total_samples = int(sample_rate * duration)
    samples = []
    
    for i in range(total_samples):
        t = i / sample_rate
        env = math.exp(-t * 16.0)
        # two slightly dissonant frequencies for modern polite error
        tone = (math.sin(2.0 * math.pi * 311.13 * t) + math.sin(2.0 * math.pi * 329.63 * t)) * 0.5 * env
        samples.append(tone * 0.6)
    return samples

out_dir = r'apps\mobile\assets\audio'
os.makedirs(out_dir, exist_ok=True)

create_wave_file(os.path.join(out_dir, 'click.wav'), generate_click())
create_wave_file(os.path.join(out_dir, 'notification.wav'), generate_notification())
create_wave_file(os.path.join(out_dir, 'success.wav'), generate_success())
create_wave_file(os.path.join(out_dir, 'error.wav'), generate_error())
print("All audio sounds generated successfully!")
