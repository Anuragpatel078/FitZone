import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Button, FormField } from '../../../components/ui'

const initialValues = {
  fullName: '',
  phone: '',
  email: '',
  message: '',
}

function validate(values) {
  const errors = {}
  const digitCount = values.phone.replace(/\D/g, '').length

  if (values.fullName.trim().length < 2) {
    errors.fullName = 'Enter your name (at least 2 characters).'
  } else if (values.fullName.trim().length > 80) {
    errors.fullName = 'Name must be 80 characters or fewer.'
  }

  if (!/^[+()\d\s-]+$/.test(values.phone) || digitCount < 7 || digitCount > 15) {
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

  return errors
}

function ContactInquiryForm() {
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState({})
  const [feedback, setFeedback] = useState(null)

  function updateField(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: '' }))
    setFeedback(null)
  }

  function handleSubmit(event) {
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

    setFeedback({
      type: 'notice',
      message:
        'Your details are valid, but this form is not connected and no message was sent. Please contact the club by phone or email.',
    })
  }

  return (
    <div className="landing-contact__form-panel">
      <p className="landing-contact__form-notice" role="note">
        This form is not connected to a message service. Messages entered here
        will not be sent.
      </p>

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
            maxLength={24}
            value={values.phone}
            onChange={updateField}
            error={errors.phone}
            required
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

        <Button type="submit">
          Check message
          <ArrowRight size={18} aria-hidden="true" />
        </Button>
      </form>
    </div>
  )
}

export default ContactInquiryForm
