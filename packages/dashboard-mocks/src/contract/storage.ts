import { describe, expect, it } from 'vitest'
import { loadSpec, type StorageAdapter } from '@dashboard/core'
import { contractDashboard } from './fixtures'

type Setup = () => StorageAdapter | Promise<StorageAdapter>

/** StorageAdapter 계약 테스트 스위트. 테스트마다 비어 있거나 독립된 저장소를 setup이 돌려줘야 한다. */
export function describeStorageAdapterContract(name: string, setup: Setup) {
  describe(`StorageAdapter 계약: ${name}`, () => {
    it('save한 Spec을 load하면 같은 내용이고 loadSpec을 통과한다', async () => {
      const storage = await setup()
      const spec = contractDashboard('c-roundtrip')
      await storage.save(spec)
      const raw = await storage.load(spec.id)
      const result = loadSpec(raw)
      expect(result.ok).toBe(true)
      if (result.ok) expect(result.spec).toMatchObject(spec)
    })

    it('같은 id로 다시 save하면 최신본으로 덮어쓴다', async () => {
      const storage = await setup()
      const spec = contractDashboard('c-overwrite')
      await storage.save(spec)
      await storage.save({ ...spec, title: '수정됨' })
      expect((await storage.load(spec.id)) as { title: string }).toMatchObject({ title: '수정됨' })
    })

    it('save 후 원본 객체를 바꿔도 저장본은 바뀌지 않는다', async () => {
      const storage = await setup()
      const spec = contractDashboard('c-isolation')
      await storage.save(spec)
      spec.title = '저장 후 변경'
      expect((await storage.load(spec.id)) as { title: string }).toMatchObject({ title: '계약 테스트 대시보드' })
    })

    it('없는 id를 load하면 reject', async () => {
      const storage = await setup()
      await expect(storage.load('c-no-such-id')).rejects.toThrow()
    })

    it('list를 구현했다면 저장한 대시보드가 포함된다', async () => {
      const storage = await setup()
      if (!storage.list) return
      await storage.save(contractDashboard('c-list'))
      const list = await storage.list()
      expect(list).toContainEqual({ id: 'c-list', title: '계약 테스트 대시보드' })
    })

    it('remove를 구현했다면 지운 뒤 load는 reject, list에서 빠지고, 없는 id 삭제는 reject', async () => {
      const storage = await setup()
      if (!storage.remove) return
      await storage.save(contractDashboard('c-remove'))
      await storage.remove('c-remove')
      await expect(storage.load('c-remove')).rejects.toThrow()
      if (storage.list) expect((await storage.list()).map((d) => d.id)).not.toContain('c-remove')
      await expect(storage.remove('c-remove')).rejects.toThrow()
    })
  })
}
