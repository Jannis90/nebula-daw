import React from 'react';
import { WebPlugin, PluginType } from '../types';
import { Knob } from './Knob';
import { Trash2, Power, Settings2, Sparkles, Layers, Activity } from 'lucide-react';

interface PluginRackProps {
  plugins: WebPlugin[];
  onUpdatePlugin: (pluginId: string, updates: Partial<WebPlugin>) => void;
  onRemovePlugin: (pluginId: string) => void;
  onAddPlugin: (name: string, type: PluginType) => void;
}

export const PluginRack = React.memo<PluginRackProps>(({ plugins, onUpdatePlugin, onRemovePlugin, onAddPlugin }) => {
  return (
    <div className="flex h-full gap-2 p-2 overflow-x-auto items-center custom-scrollbar">
      {plugins.map(plugin => (
        <div 
          key={plugin.id} 
          className={`flex-shrink-0 ${plugin.name === 'NebulaSynth' ? 'w-[450px]' : 'w-48'} h-full bg-daw-surface border border-daw-border rounded-lg flex flex-col shadow-xl transition-all border-t-2 ${plugin.active ? 'border-t-daw-accent' : 'border-t-transparent'}`}
        >
          <div className="h-8 bg-daw-panel border-b border-daw-border flex items-center justify-between px-2 rounded-t-lg">
            <div className="flex items-center gap-2">
              {plugin.type === PluginType.INSTRUMENT ? <Settings2 size={12} className="text-daw-accent"/> : <Activity size={12} className="text-daw-muted"/>}
              <span className="font-bold text-xs uppercase tracking-widest text-daw-accent">{plugin.name}</span>
            </div>
            <div className="flex gap-2">
              <button 
                onClick={() => onUpdatePlugin(plugin.id, { active: !plugin.active })}
                className={`${plugin.active ? 'text-daw-success' : 'text-daw-muted'} hover:brightness-125 transition-colors`}
              >
                <Power size={14} />
              </button>
              {plugin.type !== PluginType.INSTRUMENT && (
                <button onClick={() => onRemovePlugin(plugin.id)} className="text-daw-muted hover:text-daw-danger transition-colors">
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </div>
          
          <div className={`flex-1 p-2 grid ${plugin.name === 'NebulaSynth' ? 'grid-cols-4' : 'grid-cols-3'} gap-x-2 gap-y-3 items-center justify-items-center bg-gradient-to-br from-daw-surface to-daw-bg/50`}>
            {Object.keys(plugin.params).map(paramKey => (
              <Knob 
                key={paramKey}
                label={paramKey}
                min={0}
                max={1}
                value={plugin.params[paramKey]}
                onChange={(val) => {
                   const newParams = { ...plugin.params, [paramKey]: val };
                   onUpdatePlugin(plugin.id, { params: newParams });
                }}
                size={plugin.name === 'NebulaSynth' ? 28 : 32}
              />
            ))}
          </div>
        </div>
      ))}

      <div className="flex-shrink-0 flex flex-col gap-1 min-w-[120px] justify-center">
         <button 
           onClick={() => onAddPlugin('Delay', PluginType.EFFECT)}
           className="flex-1 rounded border border-dashed border-daw-border text-daw-muted hover:text-daw-accent hover:border-daw-accent text-[9px] flex items-center justify-center gap-1 transition-all bg-daw-panel/50 py-1"
         >
           + DELAY
         </button>
         <button 
           onClick={() => onAddPlugin('Chorus', PluginType.EFFECT)}
           className="flex-1 rounded border border-dashed border-daw-border text-daw-muted hover:text-daw-accent hover:border-daw-accent text-[9px] flex items-center justify-center gap-1 transition-all bg-daw-panel/50 py-1"
         >
           <Layers size={10}/> + CHORUS
         </button>
         <button 
           onClick={() => onAddPlugin('Reverb', PluginType.EFFECT)}
           className="flex-1 rounded border border-dashed border-daw-border text-daw-muted hover:text-daw-accent hover:border-daw-accent text-[9px] flex items-center justify-center gap-1 transition-all bg-daw-panel/50 py-1"
         >
           <Sparkles size={10}/> + REVERB
         </button>
         <button 
           onClick={() => onAddPlugin('Distortion', PluginType.EFFECT)}
           className="flex-1 rounded border border-dashed border-daw-border text-daw-muted hover:text-daw-accent hover:border-daw-accent text-[9px] flex items-center justify-center gap-1 transition-all bg-daw-panel/50 py-1"
         >
           + DISTORT
         </button>
      </div>
    </div>
  );
});