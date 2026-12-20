import {
  buildMemberPasswordChangePayload,
  buildMemberProfileUpdatePayload,
} from '../../services/memberProfileApiContract.js'
import { isValidPhoneNumber } from '../../utils/phone.js'

const PROFILE_EDITABLE_FIELDS = ['name', 'phone', 'profileImage']
const PASSWORD_SPECIAL_CHARACTER_PATTERN =
  /[!@#$%^&*(),.?":{}|<>_\-+=[\]\\;/`~]/

export const validateMemberProfileForm = (fields, originalProfile) => {
  if (fields.phone?.trim() && !isValidPhoneNumber(fields.phone)) {
    throw new Error('Enter a valid phone number with 7 to 15 digits.')
  }

  const nextFields = buildMemberProfileUpdatePayload(fields)
  const changedFields = {}

  for (const field of PROFILE_EDITABLE_FIELDS) {
    const originalValue = originalProfile[field] ?? null
    if (nextFields[field] !== originalValue) {
      changedFields[field] = nextFields[field]
    }
  }

  if (Object.keys(changedFields).length === 0) {
    throw new Error('There are no profile changes to save.')
  }

  return changedFields
}

export const validateMemberPasswordForm = ({
  currentPassword,
  newPassword,
  confirmPassword,
}) => {
  if (typeof currentPassword !== 'string' || !currentPassword) {
    throw new Error('Enter your current password.')
  }

  if (typeof newPassword !== 'string' || newPassword.length < 8) {
    throw new Error('New password must be at least 8 characters long.')
  }

  if (new TextEncoder().encode(newPassword).length > 72) {
    throw new Error('New password must not exceed 72 UTF-8 bytes.')
  }

  if (
    !/[A-Z]/.test(newPassword)
    || !/[a-z]/.test(newPassword)
    || !/\d/.test(newPassword)
    || !PASSWORD_SPECIAL_CHARACTER_PATTERN.test(newPassword)
  ) {
    throw new Error(
      'Use uppercase, lowercase, a number, and a special character.',
    )
  }

  if (newPassword === currentPassword) {
    throw new Error('New password must differ from your current password.')
  }

  if (confirmPassword !== newPassword) {
    throw new Error('Password confirmation does not match.')
  }

  return buildMemberPasswordChangePayload({
    currentPassword,
    newPassword,
  })
}
