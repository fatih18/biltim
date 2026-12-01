import { describe, expect, it } from 'bun:test'
import { type AudienceParts, eventPeople, wantedIds } from './audience'

const parts: AudienceParts = { leaderId: 'L', memberIds: ['M'], fieldManagerIds: ['F'], centralIds: ['C'], managerId: 'D' }
const everyone = (kind: Parameters<typeof eventPeople>[0]): string[] => wantedIds(eventPeople(kind, parts))

describe('who each event goes to', () => {
  it('plan created and date changed: team, field managers, Merkez Ekip', () => {
    expect(everyone('created')).toEqual(['L', 'M', 'F', 'C'])
    expect(everyone('date_changed')).toEqual(['L', 'M', 'F', 'C'])
  })
  it('approved: also the location manager', () => {
    expect(everyone('completed')).toEqual(['L', 'M', 'F', 'C', 'D'])
  })
  it('sent for approval: Merkez Ekip only', () => {
    expect(everyone('submitted')).toEqual(['C'])
  })
  it('edited while waiting: the team only', () => {
    expect(everyone('edited')).toEqual(['L', 'M'])
  })
  it('single finding: Merkez Ekip and field managers, no team and no manager', () => {
    expect(everyone('single_finding')).toEqual(['C', 'F'])
  })
  it('names each person once and drops blanks', () => {
    const people = eventPeople('completed', { ...parts, centralIds: ['F', 'C'], managerId: '' })
    expect(wantedIds(people)).toEqual(['L', 'M', 'F', 'C'])
  })
})
