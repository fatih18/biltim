import { Cpu, Gauge, HardDrive, MemoryStick } from 'lucide-react'
import { amount, formatBytes, GRID, overTone, percent, usageTone } from '../../_utils/format'
import { type Json, num, text } from '../../_utils/json'
import { Section } from '../Section'
import { type Trend, TrendStat } from '../TrendStat'

/*
 * The memory scope belongs on the tile, because the same percentage means two
 * different things: inside a container it is the cgroup working set, without one
 * it is everything the OS has not left free (nearly all of it when healthy).
 */
const SCOPE: Record<string, string> = {
  container: ' — kapsayıcıya ayrılan',
  host: ' — makinenin tamamı (önbellek dahil)',
}

export function ResourceSection({ snapshot, trend }: { snapshot: Json; trend: Trend }) {
  const cpu = num(snapshot, 'system.cpu.usage')
  const cores = num(snapshot, 'system.cpu.cores')
  const memory = num(snapshot, 'system.memory.usagePercent')
  const disk = num(snapshot, 'system.disk.usagePercent')
  const lag = num(snapshot, 'system.process.eventLoopLag')
  const used = (part: 'memory' | 'disk') =>
    `${formatBytes(num(snapshot, `system.${part}.used`))} / ${formatBytes(num(snapshot, `system.${part}.total`))}`
  return (
    <Section title="Sunucu kaynakları" subtitle="Makinenin yükü ve son ölçümlerin seyri. %80 üstü sarı, %90 üstü kırmızı.">
      <div className={GRID}>
        <TrendStat
          icon={<Cpu size={14} />}
          label="İşlemci"
          value={percent(cpu)}
          hint={cores ? `${cores} çekirdek` : undefined}
          tone={usageTone(cpu)}
          trend={trend}
          path="system.cpu.usage"
          max={100}
        />
        <TrendStat
          icon={<MemoryStick size={14} />}
          label="Bellek"
          value={percent(memory)}
          hint={`${used('memory')}${SCOPE[text(snapshot, 'system.memory.scope')] ?? ''}`}
          tone={usageTone(memory)}
          trend={trend}
          path="system.memory.usagePercent"
          max={100}
        />
        <TrendStat
          icon={<HardDrive size={14} />}
          label="Disk"
          value={percent(disk)}
          hint={used('disk')}
          tone={usageTone(disk)}
          trend={trend}
          path="system.disk.usagePercent"
          max={100}
        />
        <TrendStat
          icon={<Gauge size={14} />}
          label="Olay döngüsü gecikmesi"
          value={amount(lag, ' ms')}
          hint="Yükseldiyse sunucu isteklere geç yanıt veriyor"
          tone={overTone(lag, 100, 'warn')}
          trend={trend}
          path="system.process.eventLoopLag"
        />
      </div>
    </Section>
  )
}
