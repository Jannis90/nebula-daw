import { useState, useEffect, useCallback } from 'react';
import { TrackData, TrackType } from '../types';
import { audioEngine } from '../services/audioEngine';

interface UseMIDIProps {
  tracksRef: React.MutableRefObject<TrackData[]>;
  selectedTrackIdRef: React.MutableRefObject<string | null>;
  handlePlay: () => void;
  handleStop: () => void;
  updateTrack: (id: string, updates: Partial<TrackData>) => void;
  setTransport: React.Dispatch<React.SetStateAction<any>>;
}

export function useMIDI(props: UseMIDIProps) {
  const { tracksRef, selectedTrackIdRef, handlePlay, handleStop, updateTrack, setTransport } = props;
  const [midiConnected, setMidiConnected] = useState(false);
  const [midiDevices, setMidiDevices] = useState<MIDIInput[]>([]);
  const [selectedMidiDeviceId, setSelectedMidiDeviceId] = useState<string>('all');

  useEffect(() => {
    let midiAccess: MIDIAccess | null = null;
    const messageHandlers = new Map<string, (msg: any) => void>();

    const handleMidiAccess = async () => {
      try {
        midiAccess = await navigator.requestMIDIAccess();

        const handleGlobalMIDIMessage = (message: any, deviceId: string) => {
          if (selectedMidiDeviceId !== 'all' && selectedMidiDeviceId !== deviceId) return;
          const [status, data1, data2] = message.data;
          const command = status & 0xf0;
          const channel = status & 0x0f;

          const getTargetTracks = () => {
            let targets = tracksRef.current.filter(t => t.isRecording);
            if (targets.length === 0 && selectedTrackIdRef.current) {
              const selected = tracksRef.current.find(t => t.id === selectedTrackIdRef.current);
              if (selected) targets = [selected];
            }
            return targets.filter(t => !t.muted);
          };

          // Control Change
          if (command === 0xB0) {
            if (data1 === 117) { if (data2 > 64) handlePlay(); return; }
            if (data1 === 116) { if (data2 > 64) handleStop(); return; }
            if (data1 === 118) { if (data2 > 64) setTransport(t => ({ ...t, isRecording: !t.isRecording })); return; }
            if (data1 === 113) { if (data2 > 64) {/* Loop toggle */}; return; }

            // Modulation Wheel
            if (data1 === 1) {
              const targets = getTargetTracks();
              targets.forEach(t => {
                if (t.type !== TrackType.DRUM) {
                  audioEngine.setTrackModulation(t.id, data2 / 127);
                }
              });
              return;
            }

            // Faders
            if (data1 >= 12 && data1 <= 15) {
              const trackIndex = data1 - 12;
              const track = tracksRef.current[trackIndex];
              if (track) updateTrack(track.id, { volume: data2 / 127 });
              return;
            }
            if (data1 === 7 && channel < 4) {
              const track = tracksRef.current[channel];
              if (track) updateTrack(track.id, { volume: data2 / 127 });
              return;
            }

            // Knobs
            if (data1 >= 22 && data1 <= 25) {
              const trackIndex = data1 - 22;
              const track = tracksRef.current[trackIndex];
              if (track) updateTrack(track.id, { pan: (data2 - 64) / 64 });
              return;
            }
            if (data1 === 10 && channel < 4) {
              const track = tracksRef.current[channel];
              if (track) updateTrack(track.id, { pan: (data2 - 64) / 64 });
              return;
            }
          }

          // Pitch Bend
          if (command === 0xE0) {
            const lsb = data1;
            const msb = data2;
            const value = ((msb << 7) + lsb);
            const normalized = (value - 8192) / 8192;

            const targets = getTargetTracks();
            targets.forEach(t => {
              if (t.type !== TrackType.DRUM) {
                audioEngine.setTrackPitchBend(t.id, normalized);
              }
            });
            return;
          }

          // Note On / Note Off
          const targetTracks = getTargetTracks();
          targetTracks.forEach(track => {
            const isDrumChannel = (channel === 9);

            if (track.type === TrackType.DRUM) {
              if (!isDrumChannel) return;
            } else {
              if (isDrumChannel) return;
            }

            if (command === 144 && data2 > 0) {
              audioEngine.triggerAttack(track.id, data1, data2);
            } else if (command === 128 || (command === 144 && data2 === 0)) {
              audioEngine.triggerRelease(track.id, data1);
            }
          });
        };

        const updateDevices = () => {
          const inputs = Array.from(midiAccess!.inputs.values());
          setMidiDevices(inputs);
          setMidiConnected(inputs.length > 0);

          // Remove old handlers
          messageHandlers.forEach((handler, id) => {
            const input = midiAccess!.inputs.get(id);
            if (input) input.onmidimessage = null;
          });
          messageHandlers.clear();

          // Add new handlers
          inputs.forEach(input => {
            const handler = (msg: any) => handleGlobalMIDIMessage(msg, input.id!);
            messageHandlers.set(input.id!, handler);
            input.onmidimessage = handler;
          });
        };

        midiAccess.onstatechange = updateDevices;
        updateDevices();
      } catch (err) {
        console.warn('MIDI Access Denied or Not Supported');
      }
    };

    handleMidiAccess();

    // Cleanup
    return () => {
      if (midiAccess) {
        messageHandlers.forEach((_, id) => {
          const input = midiAccess.inputs.get(id);
          if (input) input.onmidimessage = null;
        });
        messageHandlers.clear();
      }
    };
  }, [selectedMidiDeviceId, handlePlay, handleStop, updateTrack, setTransport, tracksRef, selectedTrackIdRef]);

  return {
    midiConnected,
    midiDevices,
    selectedMidiDeviceId,
    setSelectedMidiDeviceId,
  };
}
