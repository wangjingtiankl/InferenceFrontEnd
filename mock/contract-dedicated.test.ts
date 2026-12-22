import { beforeEach, describe, expect, it } from 'vitest'
import { peelEnvelope } from '../src/lib/transport'
import { callAsync, makeDb, demoCookie, sessionCookie, ORG, dig, errorCode } from './testkit'
import type { Db, DedicatedProfileRow, ModelVersionRow } from './rows'
import { matchDedicatedProfile } from './handlers/registry/dedicatedProfiles'

let db: Db
let opCookie: Record<string, string>
let memberCookie: Record<string, string>

beforeEach(async () => {
  db = makeDb().db
  opCookie = await demoCookie(db)
  memberCookie = sessionCookie(db, 'usr_member000000000000000')
})

describe('/admin/dedicated-model-profiles (operator CRUD)', () => {
  it('enforces auth (401) and operator roster (403)', async () => {
    const anon = await callAsync(db, 'GET', '/admin/dedicated-model-profiles')
    expect(anon.res.statusCode).toBe(401)

    const member = await callAsync(db, 'GET', '/admin/dedicated-model-profiles', { cookie: memberCookie })
    expect(member.res.statusCode).toBe(403)
    expect(errorCode(member.res)).toBe('admin-guard.NOT_OPERATOR')
  })

  it('supports create, duplicate 409, get, put, patch, delete, and 404', async () => {
    const list0 = await callAsync(db, 'GET', '/admin/dedicated-model-profiles', { cookie: opCookie })
    expect(list0.res.statusCode).toBe(200)
    expect(dig<unknown[]>(list0.res.json(), 'profiles').length).toBeGreaterThanOrEqual(1)

    const created = await callAsync(db, 'POST', '/admin/dedicated-model-profiles', {
      cookie: opCookie,
      body: {
        modelKey: 'https://modelscope.cn/models/deepseek-ai/DeepSeek-R1',
        revision: 'v1',
        gpuType: 'H20-96G',
        engine: 'vllm',
        requireShelf: true,
        dedicatedTier: 'dedicated-ultra',
        verifiedSingleStreamTps: 96,
      },
    })
    expect(created.res.statusCode).toBe(201)
    const profile = dig<{ id: string; modelKey: string; requireShelf: boolean }>(created.res.json(), 'profile')
    expect(profile.modelKey).toBe('deepseek-ai/deepseek-r1')
    expect(profile.requireShelf).toBe(true)

    const conflict = await callAsync(db, 'POST', '/admin/dedicated-model-profiles', {
      cookie: opCookie,
      body: {
        modelKey: 'deepseek-ai/deepseek-r1',
        revision: 'v1',
        gpuType: 'H20-96G',
        engine: 'vllm',
      },
    })
    expect(conflict.res.statusCode).toBe(409)
    expect(errorCode(conflict.res)).toBe('gpu-sizing.DEDICATED_PROFILE_CONFLICT')

    const patched = await callAsync(db, 'PATCH', `/admin/dedicated-model-profiles/${profile.id}`, {
      cookie: opCookie,
      body: { requireShelf: false, verifiedTtftMs: 140 },
    })
    expect(patched.res.statusCode).toBe(200)
    expect(dig<{ requireShelf: boolean; verifiedTtftMs: number }>(patched.res.json(), 'profile')).toMatchObject({
      requireShelf: false,
      verifiedTtftMs: 140,
    })

    const del = await callAsync(db, 'DELETE', `/admin/dedicated-model-profiles/${profile.id}`, { cookie: opCookie })
    expect(del.res.statusCode).toBe(200)
    expect(peelEnvelope(del.res.json())).toEqual({ deleted: true })

    const missing = await callAsync(db, 'GET', `/admin/dedicated-model-profiles/${profile.id}`, { cookie: opCookie })
    expect(missing.res.statusCode).toBe(404)
    expect(errorCode(missing.res)).toBe('gpu-sizing.DEDICATED_PROFILE_NOT_FOUND')
  })

  it('accepts diffusers and speech profiles and rejects LLM tuning fields on them', async () => {
    const diffusers = await callAsync(db, 'POST', '/admin/dedicated-model-profiles', {
      cookie: opCookie,
      body: {
        modelKey: 'stabilityai/stable-diffusion-3.5-large',
        engine: 'diffusers',
        requireShelf: true,
        dedicatedTier: 'dedicated-pro',
        verifiedTtftMs: 400,
      },
    })
    expect(diffusers.res.statusCode).toBe(201)
    const diffusersProfile = dig<Record<string, unknown>>(diffusers.res.json(), 'profile')
    expect(diffusersProfile.engine).toBe('diffusers')
    expect(diffusersProfile).not.toHaveProperty('kvDtype')
    expect(diffusersProfile).not.toHaveProperty('maxModelLen')

    const speech = await callAsync(db, 'POST', '/admin/dedicated-model-profiles', {
      cookie: opCookie,
      body: { modelKey: 'funasr/paraformer-zh', engine: 'speech', requireShelf: false },
    })
    expect(speech.res.statusCode).toBe(201)
    expect(dig<{ engine: string }>(speech.res.json(), 'profile').engine).toBe('speech')

    const badDiffusers = await callAsync(db, 'POST', '/admin/dedicated-model-profiles', {
      cookie: opCookie,
      body: { modelKey: 'black-forest-labs/flux.1-dev', engine: 'diffusers', kvDtype: 'fp8' },
    })
    expect(badDiffusers.res.statusCode).toBe(400)
    expect(errorCode(badDiffusers.res)).toBe('core.INVALID_ARGUMENT')

    const badSpeech = await callAsync(db, 'POST', '/admin/dedicated-model-profiles', {
      cookie: opCookie,
      body: { modelKey: 'openai/whisper-large-v3', engine: 'speech', maxModelLen: 8192 },
    })
    expect(badSpeech.res.statusCode).toBe(400)
    expect(errorCode(badSpeech.res)).toBe('core.INVALID_ARGUMENT')

    const patched = await callAsync(db, 'PATCH', `/admin/dedicated-model-profiles/${String(diffusersProfile.id)}`, {
      cookie: opCookie,
      body: { verifiedTtftMs: 401 },
    })
    expect(patched.res.statusCode).toBe(200)
    expect(dig<{ verifiedTtftMs: number }>(patched.res.json(), 'profile').verifiedTtftMs).toBe(401)

    const badPatch = await callAsync(db, 'PATCH', `/admin/dedicated-model-profiles/${String(diffusersProfile.id)}`, {
      cookie: opCookie,
      body: { engine: 'speech', maxNumSeqs: 4 },
    })
    expect(badPatch.res.statusCode).toBe(400)
  })

  it('PUT replaces a vllm profile with a diffusers one, clearing LLM tuning fields that PATCH merge would retain', async () => {
    const created = await callAsync(db, 'POST', '/admin/dedicated-model-profiles', {
      cookie: opCookie,
      body: {
        modelKey: 'qwen/qwen3.8-0.6b-instruct',
        revision: 'main',
        gpuType: 'H20-96G',
        engine: 'vllm',
        quantization: 'fp8',
        kvDtype: 'fp8',
        maxModelLen: 32768,
      },
    })
    expect(created.res.statusCode).toBe(201)
    const profile = dig<{ id: string }>(created.res.json(), 'profile')

    const patchSwitch = await callAsync(db, 'PATCH', `/admin/dedicated-model-profiles/${profile.id}`, {
      cookie: opCookie,
      body: { engine: 'diffusers' },
    })
    expect(patchSwitch.res.statusCode).toBe(400)

    const put = await callAsync(db, 'PUT', `/admin/dedicated-model-profiles/${profile.id}`, {
      cookie: opCookie,
      body: {
        modelKey: 'qwen/qwen3.8-0.6b-instruct',
        revision: 'main',
        gpuType: 'H20-96G',
        engine: 'diffusers',
        requireShelf: true,
      },
    })
    expect(put.res.statusCode).toBe(200)
    const replaced = dig<Record<string, unknown>>(put.res.json(), 'profile')
    expect(replaced.engine).toBe('diffusers')
    expect(replaced).not.toHaveProperty('quantization')
    expect(replaced).not.toHaveProperty('kvDtype')
    expect(replaced).not.toHaveProperty('maxModelLen')
  })

  it('enforces vLLM-only cpuOffloadGb/cpuOffloadParams and the requires-Gb rule', async () => {
    const okVllm = await callAsync(db, 'POST', '/admin/dedicated-model-profiles', {
      cookie: opCookie,
      body: {
        modelKey: 'qwen/qwen3.8-cpu-offload',
        engine: 'vllm',
        cpuOffloadGb: 16,
        cpuOffloadParams: ['experts', 'layers.0.mlp'],
      },
    })
    expect(okVllm.res.statusCode).toBe(201)
    const vllmProfile = dig<{ id: string; cpuOffloadGb: number; cpuOffloadParams: string[] }>(okVllm.res.json(), 'profile')
    expect(vllmProfile).toMatchObject({ cpuOffloadGb: 16, cpuOffloadParams: ['experts', 'layers.0.mlp'] })

    const rejected: Array<Record<string, unknown>> = [
      { modelKey: 'a/b', engine: 'vllm', cpuOffloadParams: ['experts'] },
      { modelKey: 'a/b', engine: 'vllm', cpuOffloadGb: 16, cpuOffloadParams: ['bad-param!'] },
      { modelKey: 'a/b', engine: 'vllm', cpuOffloadGb: 16, cpuOffloadParams: [] },
      { modelKey: 'a/b', engine: 'vllm', cpuOffloadGb: 0 },
      { modelKey: 'a/b', engine: 'llama_cpp', cpuOffloadGb: 16 },
      { modelKey: 'a/b', engine: 'diffusers', cpuOffloadGb: 16, cpuOffloadParams: ['experts'] },
      { modelKey: 'a/b', engine: 'speech', cpuOffloadGb: 16 },
    ]
    for (const body of rejected) {
      const res = await callAsync(db, 'POST', '/admin/dedicated-model-profiles', { cookie: opCookie, body })
      expect(res.res.statusCode, JSON.stringify(body)).toBe(400)
      expect(errorCode(res.res)).toBe('core.INVALID_ARGUMENT')
    }

    const badPatch = await callAsync(db, 'PATCH', `/admin/dedicated-model-profiles/${vllmProfile.id}`, {
      cookie: opCookie,
      body: { engine: 'llama_cpp' },
    })
    expect(badPatch.res.statusCode).toBe(400)

    const put = await callAsync(db, 'PUT', `/admin/dedicated-model-profiles/${vllmProfile.id}`, {
      cookie: opCookie,
      body: { modelKey: 'qwen/qwen3.8-cpu-offload', engine: 'llama_cpp', requireShelf: true },
    })
    expect(put.res.statusCode).toBe(200)
    const replaced = dig<Record<string, unknown>>(put.res.json(), 'profile')
    expect(replaced.engine).toBe('llama_cpp')
    expect(replaced).not.toHaveProperty('cpuOffloadGb')
    expect(replaced).not.toHaveProperty('cpuOffloadParams')
  })
})

describe('matchDedicatedProfile backend parity', () => {
  function versionRow(patch: Partial<ModelVersionRow>): ModelVersionRow {
    const base = db.versions.find((v) => v.id === 'ver_hubv1default00000000')!
    return { ...base, hubRef: 'Qwen/Qwen3.8-0.6B-Instruct@master', msRepo: null, msRevision: null, ...patch }
  }

  function profileRow(patch: Partial<DedicatedProfileRow> & { id: string }): DedicatedProfileRow {
    return {
      modelKey: 'qwen/qwen3.8-0.6b-instruct',
      revision: null,
      gpuType: null,
      engine: 'vllm',
      extra: {},
      requireShelf: true,
      ...patch,
    }
  }

  it('filters by gpuType before specificity: a revision-specific wrong-gpu profile does not shadow gpu-specific', () => {
    db.dedicatedProfiles.length = 0
    db.dedicatedProfiles.push(
      profileRow({ id: 'dp_rev_wrong_gpu', revision: 'master', gpuType: 'A100-80G', dedicatedTier: 'rev-spec-wrong-gpu' }),
      profileRow({ id: 'dp_other_rev', revision: 'other', gpuType: 'H20-96G', dedicatedTier: 'wrong-rev' }),
      profileRow({ id: 'dp_gpu_spec', revision: null, gpuType: 'H20-96G', dedicatedTier: 'gpu-spec' }),
      profileRow({ id: 'dp_wildcard', revision: null, gpuType: null, dedicatedTier: 'wildcard' }),
    )
    const matched = matchDedicatedProfile(db, undefined, versionRow({}), 'H20-96G')
    expect(matched?.id).toBe('dp_gpu_spec')
  })

  it('prefers revision-specific over gpu-specific when both are gpu-eligible, and picks by id on ties', () => {
    db.dedicatedProfiles.length = 0
    db.dedicatedProfiles.push(
      profileRow({ id: 'dp_gpu_spec', revision: null, gpuType: 'H20-96G' }),
      profileRow({ id: 'dp_rev_spec', revision: 'master', gpuType: null }),
    )
    expect(matchDedicatedProfile(db, undefined, versionRow({}), 'H20-96G')?.id).toBe('dp_rev_spec')
    expect(matchDedicatedProfile(db, undefined, versionRow({}))?.id).toBe('dp_rev_spec')

    db.dedicatedProfiles.length = 0
    db.dedicatedProfiles.push(profileRow({ id: 'dp_b' }), profileRow({ id: 'dp_a' }))
    expect(matchDedicatedProfile(db, undefined, versionRow({}), 'H20-96G')?.id).toBe('dp_a')
  })

  it('resolves identity from msRepo/msRevision first, then hubRef, then manifestUri', () => {
    db.dedicatedProfiles.length = 0
    db.dedicatedProfiles.push(
      profileRow({ id: 'dp_hub', modelKey: 'other/repo', revision: 'hubrev' }),
      profileRow({ id: 'dp_ms', modelKey: 'custom/repo', revision: 'r9' }),
      profileRow({ id: 'dp_manifest', modelKey: 'custom/model-x', revision: null }),
    )
    const msVersion = versionRow({ hubRef: 'Other/Repo@hubrev', msRepo: 'Custom/Repo', msRevision: 'r9' })
    expect(matchDedicatedProfile(db, undefined, msVersion, 'H20-96G')?.id).toBe('dp_ms')

    const manifestVersion = versionRow({ hubRef: null, manifestUri: 'https://host/models/Custom/Model-X' })
    expect(matchDedicatedProfile(db, undefined, manifestVersion, 'H20-96G')?.id).toBe('dp_manifest')

    const hubVersion = versionRow({ hubRef: 'Other/Repo@hubrev' })
    expect(matchDedicatedProfile(db, undefined, hubVersion, 'H20-96G')?.id).toBe('dp_hub')
  })
})

describe('dedicated summary & requireShelf integration', () => {
  it('attaches tenant-safe dedicated summary on reserved options & quote without leaking GPU fields', async () => {
    const opts = await callAsync(
      db,
      'GET',
      `/deployments/reserved/options?orgId=${ORG}&modelId=mdl_hubqwen00000000000000&versionId=ver_hubv1default00000000`,
      { cookie: memberCookie },
    )
    expect(opts.res.statusCode).toBe(200)
    const optsBody = peelEnvelope<{ dedicated?: Record<string, unknown> }>(opts.res.json())
    expect(optsBody.dedicated?.badge).toBe('dedicated')
    expect(optsBody.dedicated).not.toHaveProperty('gpuType')
    expect(optsBody.dedicated).not.toHaveProperty('compileCacheDir')

    const quote = await callAsync(db, 'POST', `/deployments/reserved/quote?orgId=${ORG}`, {
      cookie: memberCookie,
      body: {
        modelId: 'mdl_hubqwen00000000000000',
        versionId: 'ver_hubv1default00000000',
        speedTps: 64,
        contextLength: 8192,
        peakConcurrency: 4,
      },
    })
    expect(quote.res.statusCode).toBe(200)
    const quoteBody = peelEnvelope<{ sellable: boolean; dedicated?: Record<string, unknown> }>(quote.res.json())
    expect(quoteBody.sellable).toBe(true)
    expect(quoteBody.dedicated?.badge).toBe('dedicated')
    expect(quoteBody.dedicated?.verifiedSingleStreamTps).toBe(128)
  })

  it('operator /sizing/plan returns dedicatedProfile + requireShelf and POST /deployments validates Shelf', async () => {
    const catalogRes = await callAsync(db, 'GET', `/gpu/catalog?orgId=${ORG}`, { cookie: opCookie })
    const catalog = dig<Record<string, unknown>>(catalogRes.res.json(), 'catalog')

    const denied = await callAsync(db, 'POST', `/sizing/plan?orgId=${ORG}`, {
      cookie: memberCookie,
      body: {
        versionId: 'ver_hubv1default00000000',
        detection: { family: 'qwen', architecture: 'Qwen3ForCausalLM', parameterCount: 0.6, confidence: 'high' },
        gpuCatalog: catalog,
      },
    })
    expect(denied.res.statusCode).toBe(403)

    const planned = await callAsync(db, 'POST', `/sizing/plan?orgId=${ORG}`, {
      cookie: opCookie,
      body: {
        versionId: 'ver_hubv1default00000000',
        detection: { family: 'qwen', architecture: 'Qwen3ForCausalLM', parameterCount: 0.6, confidence: 'high' },
        gpuCatalog: catalog,
      },
    })
    expect(planned.res.statusCode).toBe(200)
    const plan = dig<{
      dedicatedProfile?: { id: string; requireShelf: boolean }
      dedicated?: { badge: string }
      runtimeConfig?: { extra?: { requireShelf?: boolean } }
    }>(planned.res.json(), 'plan')
    expect(plan.dedicatedProfile?.requireShelf).toBe(true)
    expect(plan.dedicated?.badge).toBe('dedicated')
    expect(plan.runtimeConfig?.extra?.requireShelf).toBe(true)

    const depOk = await callAsync(db, 'POST', `/deployments?orgId=${ORG}`, {
      cookie: opCookie,
      body: {
        modelId: 'mdl_hubqwen00000000000000',
        versionId: 'ver_hubv1default00000000',
        name: 'shelf-ok-dep',
        plan,
      },
    })
    expect(depOk.res.statusCode).toBe(201)

    const noShelfVer = db.versions.find((v) => v.id === 'ver_hubv2trainbase000000')!
    noShelfVer.manifestUri = ''
    const depRefused = await callAsync(db, 'POST', `/deployments?orgId=${ORG}`, {
      cookie: opCookie,
      body: {
        modelId: 'mdl_hubqwen00000000000000',
        versionId: 'ver_hubv2trainbase000000',
        name: 'shelf-missing-dep',
        plan,
      },
    })
    expect(depRefused.res.statusCode).toBe(409)
    expect(errorCode(depRefused.res)).toBe('deployment-lifecycle.PROVISIONING_FAILED')
  })

  it('cross-wildcard: a revision-specific wrong-gpu profile does not shadow the gpu-specific profile in /sizing/plan', async () => {
    const wrongGpu = await callAsync(db, 'POST', '/admin/dedicated-model-profiles', {
      cookie: opCookie,
      body: { modelKey: 'qwen/qwen3.8-0.6b-instruct', revision: 'master', gpuType: 'A100-80G', engine: 'vllm', dedicatedTier: 'rev-spec-wrong-gpu' },
    })
    expect(wrongGpu.res.statusCode).toBe(201)
    const gpuSpec = await callAsync(db, 'POST', '/admin/dedicated-model-profiles', {
      cookie: opCookie,
      body: { modelKey: 'qwen/qwen3.8-0.6b-instruct', revision: null, gpuType: 'H20-96G', engine: 'vllm', dedicatedTier: 'gpu-spec' },
    })
    expect(gpuSpec.res.statusCode).toBe(201)
    const gpuSpecProfile = dig<{ id: string }>(gpuSpec.res.json(), 'profile')

    const catalogRes = await callAsync(db, 'GET', `/gpu/catalog?orgId=${ORG}`, { cookie: opCookie })
    const catalog = dig<Record<string, unknown>>(catalogRes.res.json(), 'catalog')
    const planned = await callAsync(db, 'POST', `/sizing/plan?orgId=${ORG}`, {
      cookie: opCookie,
      body: {
        versionId: 'ver_hubv1default00000000',
        detection: { family: 'qwen', architecture: 'Qwen3ForCausalLM', parameterCount: 0.6, confidence: 'high' },
        gpuCatalog: catalog,
        overrides: { gpuType: 'H20-96G' },
      },
    })
    expect(planned.res.statusCode).toBe(200)
    const plan = dig<{ dedicatedProfile?: { id: string; dedicatedTier?: string } }>(planned.res.json(), 'plan')
    expect(plan.dedicatedProfile?.id).toBe(gpuSpecProfile.id)
    expect(plan.dedicatedProfile?.dedicatedTier).toBe('gpu-spec')
  })
})
