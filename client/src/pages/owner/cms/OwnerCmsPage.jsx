import { formatPrice } from '../../../utils/price'
import { useEffect, useState } from 'react'
import { AlertCircle, Plus, RefreshCw, Save, Send, Trash2 } from 'lucide-react'
import { Button, Card } from '../../../components/ui'
import ImageUploadField from '../../../components/ui/ImageUploadField'
import {
  getCms,
  getCmsGyms,
  getCmsPlans,
  getCmsTrainers,
  updateCmsAbout,
  updateCmsFacilities,
  updateCmsPlanPublication,
  updateCmsTrainerPublication,
} from '../../../services/cms.service'
import { getCmsErrorMessage } from '../../../services/cmsApiContract'
import { resolveMediaUrl } from '../../../services/mediaUrl'
import './OwnerCmsPage.css'

const emptyAbout = {
  headline: '',
  introduction: '',
  description: '',
  mission: '',
  imageUrl: null,
}

function OwnerCmsPage() {
  const [gyms, setGyms] = useState([])
  const [selectedGymId, setSelectedGymId] = useState('')
  const [cms, setCms] = useState(null)
  const [trainers, setTrainers] = useState(null)
  const [plans, setPlans] = useState(null)
  const [aboutDraft, setAboutDraft] = useState(emptyAbout)
  const [facilitiesDraft, setFacilitiesDraft] = useState([])
  const [gymLoadState, setGymLoadState] = useState({
    key: null,
    status: 'loading',
    error: null,
  })
  const [cmsLoadState, setCmsLoadState] = useState({
    key: null,
    status: 'loading',
    error: null,
  })
  const [retry, setRetry] = useState(0)
  const [savingSection, setSavingSection] = useState('')
  const [pendingItem, setPendingItem] = useState('')
  const [notice, setNotice] = useState('')
  const [listPage, setListPage] = useState(1)

  useEffect(() => {
    let active = true
    const key = String(retry)

    getCmsGyms()
      .then((result) => {
        if (!active) return
        setGyms(result)
        if (result.length === 1) setSelectedGymId(result[0].id)
        setGymLoadState({ key, status: 'success', error: null })
      })
      .catch((error) => {
        if (!active) return
        setGymLoadState({ key, status: 'error', error })
      })

    return () => { active = false }
  }, [retry])

  useEffect(() => {
    if (!selectedGymId) {
      return undefined
    }

    const controller = new AbortController()
    let active = true
    const key = `${selectedGymId}:${listPage}:${retry}`

    Promise.all([
      getCms(selectedGymId, { signal: controller.signal }),
      getCmsTrainers(selectedGymId, { page: listPage, limit: 10 }, {
        signal: controller.signal,
      }),
      getCmsPlans(selectedGymId, { page: listPage, limit: 10 }, {
        signal: controller.signal,
      }),
    ])
      .then(([content, trainerResult, planResult]) => {
        if (!active) return
        setCms(content)
        setAboutDraft(content.sections.about.draft)
        setFacilitiesDraft(content.sections.facilities.draft)
        setTrainers(trainerResult)
        setPlans(planResult)
        setCmsLoadState({ key, status: 'success', error: null })
      })
      .catch((error) => {
        if (!active || controller.signal.aborted) return
        setCmsLoadState({ key, status: 'error', error })
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [selectedGymId, listPage, retry])

  const gymStateForRetry = gymLoadState.key === String(retry)
    ? gymLoadState
    : null
  const cmsRequestKey = selectedGymId
    ? `${selectedGymId}:${listPage}:${retry}`
    : ''
  const cmsStateForRequest = cmsLoadState.key === cmsRequestKey
    ? cmsLoadState
    : null
  const isLoadingGyms = !gymStateForRetry
    || gymStateForRetry.status === 'loading'
  const isLoadingCms = Boolean(selectedGymId)
    && (!cmsStateForRequest || cmsStateForRequest.status === 'loading')
  const loadError = gymStateForRetry?.status === 'error'
    ? gymStateForRetry.error
    : cmsStateForRequest?.status === 'error'
      ? cmsStateForRequest.error
      : null

  const refreshLists = async () => {
    const [trainerResult, planResult] = await Promise.all([
      getCmsTrainers(selectedGymId, { page: listPage, limit: 10 }),
      getCmsPlans(selectedGymId, { page: listPage, limit: 10 }),
    ])
    setTrainers(trainerResult)
    setPlans(planResult)
  }

  const saveAbout = async (action) => {
    setSavingSection('about')
    setNotice('')
    try {
      const result = await updateCmsAbout(selectedGymId, {
        ...(action === 'unpublish' ? { action } : { action, ...aboutDraft }),
      })
      setCms(result)
      setAboutDraft(result.sections.about.draft)
      setNotice({
        type: 'success',
        message: action === 'publish'
          ? 'About content published.'
          : action === 'unpublish'
            ? 'About content unpublished.'
            : 'About draft saved.',
      })
    } catch (error) {
      setNotice({
        type: 'error',
        message: getCmsErrorMessage(error),
        errors: error?.errors ?? [],
      })
    } finally {
      setSavingSection('')
    }
  }

  const saveFacilities = async (action) => {
    setSavingSection('facilities')
    setNotice('')
    try {
      const result = await updateCmsFacilities(selectedGymId, {
        ...(action === 'unpublish'
          ? { action }
          : {
            action,
            facilities: facilitiesDraft.map(({
              title,
              description,
              imageUrl,
              displayOrder,
            }) => ({
              title,
              description,
              imageUrl,
              displayOrder,
            })),
          }),
      })
      setCms(result)
      setFacilitiesDraft(result.sections.facilities.draft)
      setNotice({
        type: 'success',
        message: action === 'publish'
          ? 'Facilities published.'
          : action === 'unpublish'
            ? 'Facilities unpublished.'
            : 'Facilities draft saved.',
      })
    } catch (error) {
      setNotice({
        type: 'error',
        message: getCmsErrorMessage(error),
        errors: error?.errors ?? [],
      })
    } finally {
      setSavingSection('')
    }
  }

  const setPublication = async (kind, itemId, isPublished) => {
    const key = `${kind}:${itemId}`
    setPendingItem(key)
    setNotice('')
    try {
      if (kind === 'trainer') {
        await updateCmsTrainerPublication(selectedGymId, itemId, isPublished)
      } else {
        await updateCmsPlanPublication(selectedGymId, itemId, isPublished)
      }
      await refreshLists()
      setNotice({ type: 'success', message: 'Website visibility updated.' })
    } catch (error) {
      setNotice({
        type: 'error',
        message: getCmsErrorMessage(error),
        errors: error?.errors ?? [],
      })
    } finally {
      setPendingItem('')
    }
  }

  const changeGym = (event) => {
    setListPage(1)
    setNotice('')
    setSelectedGymId(event.target.value)
  }

  const addFacility = () => {
    setFacilitiesDraft((current) => [
      ...current,
      {
        id: null,
        title: '',
        description: '',
        imageUrl: null,
        displayOrder: current.length,
      },
    ])
  }

  const updateFacility = (index, field, value) => {
    setFacilitiesDraft((current) => current.map((facility, facilityIndex) => (
      facilityIndex === index
        ? { ...facility, [field]: field === 'imageUrl' ? value || null : value }
        : facility
    )))
  }

  if (isLoadingGyms || isLoadingCms) {
    return <div className="owner-cms__state" role="status">Loading website content…</div>
  }

  if (loadError) {
    return (
      <div className="owner-cms__state owner-cms__state--error" role="alert">
        <AlertCircle aria-hidden="true" />
        <p>{getCmsErrorMessage(loadError)}</p>
        <Button onClick={() => setRetry((value) => value + 1)} variant="secondary">
          <RefreshCw aria-hidden="true" size={16} /> Retry
        </Button>
      </div>
    )
  }

  if (gyms.length === 0) {
    return (
      <div className="owner-cms__state">
        <h2>No gym is available for website management.</h2>
        <p>Create or configure a gym before editing its public website.</p>
      </div>
    )
  }

  return (
    <div className="owner-cms">
      <header className="owner-cms__header">
        <div>
          <span className="owner-cms__eyebrow">Website content</span>
          <h2>Manage your public website</h2>
          <p>Save drafts without changing the live site, then publish when ready.</p>
        </div>
        {gyms.length > 1 ? (
          <label className="owner-cms__gym-select">
            Select gym
            <select onChange={changeGym} value={selectedGymId}>
              <option value="">Choose a gym</option>
              {gyms.map((gym) => <option key={gym.id} value={gym.id}>{gym.name}</option>)}
            </select>
          </label>
        ) : null}
      </header>

      {!selectedGymId ? (
        <div className="owner-cms__state">
          Select an owner-owned gym to manage its website content.
        </div>
      ) : cms ? (
        <>
          <div className="owner-cms__gym-name"><strong>{cms.gym.name}</strong></div>
          {notice ? (
            <div
              className={`owner-cms__notice owner-cms__notice--${notice.type}`}
              role={notice.type === 'error' ? 'alert' : 'status'}
              aria-live={notice.type === 'error' ? 'assertive' : 'polite'}
            >
              <p>{notice.message}</p>
              {notice.errors?.length ? (
                <ul>
                  {notice.errors.map((item, index) => (
                    <li key={`${item.field || 'error'}-${index}`}>
                      {item.field ? `${item.field}: ` : ''}{item.message}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          <nav className="owner-cms__section-nav" aria-label="Website content sections">
            <a href="#cms-about">About</a>
            <a href="#cms-facilities">Facilities</a>
            <a href="#cms-trainers">Trainers</a>
            <a href="#cms-plans">Membership plans</a>
          </nav>

          <Card className="owner-cms__section" id="cms-about">
            <SectionHeading
              eyebrow="Section A"
              title="About"
              status={cms.sections.about.status}
              changed={cms.sections.about.hasUnpublishedChanges}
            />
            <div className="owner-cms__form-grid">
              <TextField label="Headline" value={aboutDraft.headline} maxLength={150}
                onChange={(value) => setAboutDraft({ ...aboutDraft, headline: value })} />
              <ImageUploadField
                className="owner-cms__field"
                context="cms"
                id="cms-about-image"
                label="Image URL (HTTPS or root-relative)"
                onChange={(value) => setAboutDraft({ ...aboutDraft, imageUrl: value || null })}
                resourceId={selectedGymId}
                value={aboutDraft.imageUrl || ''}
              />
              <CmsImagePreview src={aboutDraft.imageUrl} alt={aboutDraft.headline || 'About section'} />
              <TextArea label="Introduction" value={aboutDraft.introduction} maxLength={1000}
                onChange={(value) => setAboutDraft({ ...aboutDraft, introduction: value })} />
              <TextArea label="Description" value={aboutDraft.description} maxLength={5000}
                onChange={(value) => setAboutDraft({ ...aboutDraft, description: value })} />
              <TextArea label="Mission" value={aboutDraft.mission} maxLength={2000}
                onChange={(value) => setAboutDraft({ ...aboutDraft, mission: value })} />
            </div>
            <SectionActions busy={savingSection === 'about'} onSave={() => saveAbout('draft')}
              onPublish={() => saveAbout('publish')}
              canUnpublish={cms.sections.about.status === 'published'}
              onUnpublish={() => {
                if (window.confirm('Unpublish the About section from the public website?')) {
                  return saveAbout('unpublish')
                }
                return undefined
              }} />
          </Card>

          <Card className="owner-cms__section" id="cms-facilities">
            <SectionHeading
              eyebrow="Section B"
              title="Facilities & amenities"
              status={cms.sections.facilities.status}
              changed={cms.sections.facilities.hasUnpublishedChanges}
            />
            {facilitiesDraft.length === 0 ? (
              <p className="owner-cms__empty">No facilities added yet.</p>
            ) : null}
            <div className="owner-cms__facilities">
              {facilitiesDraft.map((facility, index) => (
                <div className="owner-cms__facility" key={facility.id || `new-${index}`}>
                  <TextField label="Title" value={facility.title} maxLength={120}
                    onChange={(value) => updateFacility(index, 'title', value)} />
                  <TextArea label="Description" value={facility.description} maxLength={1000}
                    onChange={(value) => updateFacility(index, 'description', value)} />
                  <ImageUploadField
                    className="owner-cms__field"
                    context="cms"
                    id={`cms-facility-image-${index}`}
                    label="Image URL"
                    onChange={(value) => updateFacility(index, 'imageUrl', value)}
                    resourceId={selectedGymId}
                    value={facility.imageUrl || ''}
                  />
                  <CmsImagePreview src={facility.imageUrl} alt={facility.title || 'Facility'} />
                  <TextField label="Display order" type="number" value={facility.displayOrder} min={0} max={10000}
                    onChange={(value) => updateFacility(index, 'displayOrder', Number(value))} />
                  <button className="owner-cms__remove" type="button" aria-label={`Remove ${facility.title || 'facility'}`}
                    onClick={() => setFacilitiesDraft((current) => current.filter((_, itemIndex) => itemIndex !== index))}>
                    <Trash2 size={16} aria-hidden="true" /> Remove
                  </button>
                </div>
              ))}
            </div>
            <div className="owner-cms__actions">
              <Button onClick={addFacility} variant="secondary"><Plus size={16} /> Add facility</Button>
              <SectionActions busy={savingSection === 'facilities'} onSave={() => saveFacilities('draft')}
                onPublish={() => saveFacilities('publish')}
                canUnpublish={cms.sections.facilities.status === 'published'}
                onUnpublish={() => {
                  if (window.confirm('Unpublish Facilities from the public website?')) {
                    return saveFacilities('unpublish')
                  }
                  return undefined
                }} />
            </div>
          </Card>

          <Card className="owner-cms__section" id="cms-trainers">
            <SectionHeading eyebrow="Section C" title="Trainers" subtitle="Only active, published trainers appear publicly." />
            <VisibilityList
              items={trainers?.trainers || []}
              kind="trainer"
              isPending={pendingItem}
              onToggle={setPublication}
              emptyText="No trainer profiles are available for this gym."
            />
          </Card>

          <Card className="owner-cms__section" id="cms-plans">
            <SectionHeading eyebrow="Section D" title="Membership plans" subtitle="Prices are managed in Membership Plans, not here." />
            <VisibilityList
              items={plans?.plans || []}
              kind="plan"
              isPending={pendingItem}
              onToggle={setPublication}
              emptyText="No membership plans are available for this gym."
            />
          </Card>

          <Pagination
            page={listPage}
            totalPages={Math.max(trainers?.pagination.totalPages || 0, plans?.pagination.totalPages || 0)}
            onChange={setListPage}
          />
        </>
      ) : null}
    </div>
  )
}

function SectionHeading({ eyebrow, title, status, changed, subtitle }) {
  return (
    <div className="owner-cms__section-heading">
      <div>
        {eyebrow ? <span className="owner-cms__eyebrow">{eyebrow}</span> : null}
        <h3>{title}</h3>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {status ? (
        <span className={`owner-cms__badge owner-cms__badge--${status}`}>
          {status === 'published' ? 'Published' : 'Draft'}
        </span>
      ) : null}
      {changed ? <span className="owner-cms__changed">Unpublished changes</span> : null}
    </div>
  )
}

function TextField({ label, value, onChange, maxLength, type = 'text', min, max }) {
  return (
    <label className="owner-cms__field">
      <span>{label}</span>
      <input maxLength={maxLength} max={max} min={min} onChange={(event) => onChange(event.target.value)}
        type={type} value={value ?? ''} />
    </label>
  )
}

function TextArea({ label, value, onChange, maxLength }) {
  return (
    <label className="owner-cms__field">
      <span>{label}</span>
      <textarea maxLength={maxLength} onChange={(event) => onChange(event.target.value)}
        rows={3} value={value ?? ''} />
    </label>
  )
}

function SectionActions({
  busy,
  onSave,
  onPublish,
  canUnpublish,
  onUnpublish,
}) {
  return (
    <div className="owner-cms__section-actions">
      {canUnpublish ? (
        <Button disabled={busy} onClick={onUnpublish} variant="secondary">
          Unpublish
        </Button>
      ) : null}
      <Button disabled={busy} onClick={onSave} variant="secondary">
        <Save size={16} aria-hidden="true" /> Save draft
      </Button>
      <Button disabled={busy} onClick={onPublish}>
        <Send size={16} aria-hidden="true" /> Publish
      </Button>
    </div>
  )
}

function VisibilityList({ items, kind, isPending, onToggle, emptyText }) {
  if (items.length === 0) {
    return <p className="owner-cms__empty">{emptyText}</p>
  }

  return (
    <div className="owner-cms__visibility-list">
      {items.map((item) => {
        const label = kind === 'plan' ? item.name : item.name
        const key = `${kind}:${item.id}`
        const canPublish = item.isActive

        return (
          <div className="owner-cms__visibility-row" key={item.id}>
            <div>
              {kind === 'trainer' ? (
                <CmsImagePreview
                  src={item.profileImage}
                  alt={`${item.name} profile`}
                  compact
                />
              ) : null}
              <strong>{label}</strong>
              <span>
                {kind === 'plan'
                  ? `${item.duration} days · ${formatPrice(item.price)}`
                  : item.specialization}
                {!canPublish ? ' · Inactive' : ''}
              </span>
            </div>
            <label className="owner-cms__switch">
              <input checked={item.isPublished} disabled={isPending === key || (!canPublish && !item.isPublished)}
                onChange={(event) => onToggle(kind, item.id, event.target.checked)} type="checkbox" />
              <span>{item.isPublished ? 'Published' : 'Draft'}</span>
            </label>
          </div>
        )
      })}
    </div>
  )
}

function CmsImagePreview({ src, alt, compact = false }) {
  const [failedSrc, setFailedSrc] = useState('')
  const isRootRelative = typeof src === 'string'
    && src.startsWith('/')
    && !src.startsWith('//')
    && !src.includes('\\')
  let isHttps = false

  if (typeof src === 'string' && !isRootRelative) {
    try {
      const url = new URL(src)
      isHttps = url.protocol === 'https:' && !url.username && !url.password
    } catch {
      isHttps = false
    }
  }

  if (!src || (!isRootRelative && !isHttps)) return null

  if (failedSrc === src) {
    return (
      <div
        className={`owner-cms__image-unavailable${compact ? ' owner-cms__image-unavailable--compact' : ''}`}
        role="img"
        aria-label={`${alt} image preview unavailable`}
      >
        Image preview unavailable
      </div>
    )
  }

  return (
    <figure className={`owner-cms__image-preview${compact ? ' owner-cms__image-preview--compact' : ''}`}>
      <img
        alt={alt}
        loading="lazy"
        onError={() => setFailedSrc(src)}
        src={resolveMediaUrl(src)}
      />
      <figcaption>{alt} preview</figcaption>
    </figure>
  )
}

function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null

  return (
    <div className="owner-cms__pagination">
      <Button disabled={page <= 1} onClick={() => onChange(page - 1)} variant="secondary">Previous</Button>
      <span>Page {page} of {totalPages}</span>
      <Button disabled={page >= totalPages} onClick={() => onChange(page + 1)} variant="secondary">Next</Button>
    </div>
  )
}

export default OwnerCmsPage
