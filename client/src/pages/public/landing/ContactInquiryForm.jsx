import { useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Button, FormField } from '../../../components/ui'
import { isValidPhoneNumber } from '../../../utils/phone'
import {
  getContactSubmissionErrorMessage,
  mapContactSubmissionResponse,
  createContactIdempotencyKey,
  submitContactMessage,
} from '../../../services/contact.service'

const initialValues = {
  fullName: '',
  phone: '',
  email: '',
  subject: 'Membership inquiry',
  message: '',
}

function validate(values) {
  const errors = {}
  if (values.fullName.trim().length < 2) {
    errors.fullName = 'Enter your name (at least 2 characters).'
  } else if (values.fullName.trim().length > 80) {
    errors.fullName = 'Name must be 80 characters or fewer.'
  }

  if (
    values.phone &&
    !isValidPhoneNumber(values.phone)
  ) {
    errors.phone = 'Enter a valid phone number with 7 to 15 digits.'
  }

  if (
    values.email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())
  ) {
    errors.email = 'Enter a valid email address.'
  }

  if (values.message.trim().length < 10) {
    errors.message = 'Please enter at least 10 characters.'
  } else if (values.message.trim().length > 1000) {
    errors.message = 'Message must be 1000 characters or fewer.'
  }

  if (
    values.subject.trim().length < 3 ||
    values.subject.trim().length > 120 ||
    /[<>\r\n]/.test(values.subject) ||
    [...values.subject].some((character) => {
      const code = character.charCodeAt(0)
      return code < 32 || code === 127
    })
  ) {
    errors.subject = 'Choose a valid inquiry subject.'
  }

  return errors
}

function ContactInquiryForm() {
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState({})
  const [feedback, setFeedback] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const idempotencyRef = useRef(null)

  function updateField(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: '' }))
    setFeedback(null)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const validationErrors = validate(values)
    setErrors(validationErrors)

    if (Object.values(validationErrors).some(Boolean)) {
      setFeedback({
        type: 'error',
        message: 'Please correct the highlighted fields. Nothing was sent.',
      })
      return
    }

    setSubmitting(true)
    setFeedback(null)
    const payload = {
      name: values.fullName,
      phone: values.phone,
      email: values.email,
      subject: values.subject,
      message: values.message,
    }
    const payloadKey = JSON.stringify(payload)

    try {
      if (idempotencyRef.current?.payloadKey !== payloadKey) {
        idempotencyRef.current = {
          payloadKey,
          key: createContactIdempotencyKey(),
        }
      }
      const response = await submitContactMessage(
        payload,
        idempotencyRef.current.key,
      )
      const result = mapContactSubmissionResponse(response)
      setFeedback({
        type: 'success',
        message: result.duplicate
          ? 'This message was already sent. We will get back to you soon.'
          : 'Your message has been sent. We will get back to you soon.',
      })
      setValues(initialValues)
      idempotencyRef.current = null
    } catch (error) {
      setFeedback({
        type: 'error',
        message: getContactSubmissionErrorMessage(error),
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="landing-contact__form-panel">
      {feedback ? (
        <p
          className={`landing-contact__feedback landing-contact__feedback--${feedback.type}`}
          role={feedback.type === 'error' ? 'alert' : 'status'}
        >
          {feedback.message}
        </p>
      ) : null}

      <form
        className="landing-contact__form"
        noValidate
        onSubmit={handleSubmit}
      >
        <div className="landing-contact__form-row">
          <FormField
            id="contact-name"
            name="fullName"
            label="Full Name"
            placeholder="Aarav Patel"
            autoComplete="name"
            maxLength={80}
            value={values.fullName}
            onChange={updateField}
            error={errors.fullName}
            required
          />
          <FormField
            id="contact-phone"
            name="phone"
            label="Phone Number"
            type="tel"
            placeholder="+91 98765 43210"
            autoComplete="tel"
            maxLength={20}
            value={values.phone}
            onChange={updateField}
            error={errors.phone}
            required={false}
          />
        </div>

        <FormField
          id="contact-email"
          name="email"
          label="Email Address"
          type="email"
          placeholder="aarav@example.com"
          autoComplete="email"
          maxLength={254}
          value={values.email}
          onChange={updateField}
          error={errors.email}
          required
        />

        <div className="form-field">
          <label className="form-field__label" htmlFor="contact-subject">
            Subject
            <span className="form-field__required" aria-hidden="true">*</span>
          </label>
          <select
            id="contact-subject"
            name="subject"
            className="form-field__control"
            value={values.subject}
            onChange={updateField}
            aria-invalid={errors.subject ? 'true' : undefined}
            required
          >
            <option value="Membership inquiry">Membership inquiry</option>
            <option value="Private floor tour">Private floor tour</option>
            <option value="Personal training">Personal training</option>
            <option value="Corporate membership">Corporate membership</option>
            <option value="General inquiry">General inquiry</option>
          </select>
          {errors.subject ? (
            <span className="form-field__error">{errors.subject}</span>
          ) : null}
        </div>

        <div className="form-field">
          <label className="form-field__label" htmlFor="contact-message">
            Training Goals or Inquiry
            <span className="form-field__required" aria-hidden="true">
              {' '}
              *
            </span>
          </label>
          <textarea
            id="contact-message"
            name="message"
            rows={4}
            maxLength={1000}
            placeholder="Interested in a floor tour this week."
            value={values.message}
            onChange={updateField}
            aria-invalid={errors.message ? 'true' : undefined}
            aria-describedby={
              errors.message ? 'contact-message-error' : undefined
            }
            required
          />
          {errors.message ? (
            <span
              id="contact-message-error"
              className="form-field__error"
            >
              {errors.message}
            </span>
          ) : null}
        </div>

        <Button type="submit" disabled={submitting}>
          {submitting ? 'Sending...' : 'Send message'}
          <ArrowRight size={18} aria-hidden="true" />
        </Button>
      </form>
    </div>
  )
}

export default ContactInquiryForm
