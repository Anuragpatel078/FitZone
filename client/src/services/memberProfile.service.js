import apiClient from './apiClient.js'
import { withCsrf } from './csrf.service.js'
import {
  buildMemberPasswordChangePayload,
  buildMemberProfileUpdatePayload,
  mapMemberPasswordChangeResponse,
  mapMemberProfileResponse,
  MEMBER_CHANGE_PASSWORD_API_PATH,
  MEMBER_PROFILE_API_PATH,
} from './memberProfileApiContract.js'

let memberPasswordChangeNotice = ''

export const setMemberPasswordChangeNotice = (notice) => {
  memberPasswordChangeNotice = notice
}

export const consumeMemberPasswordChangeNotice = () => {
  const notice = memberPasswordChangeNotice
  memberPasswordChangeNotice = ''
  return notice
}

export const createMemberProfileService = ({
  client = apiClient,
  csrfRequest = withCsrf,
} = {}) => ({
  async getProfile({ signal } = {}) {
    const response = await client.get(MEMBER_PROFILE_API_PATH, { signal })
    return mapMemberProfileResponse(response)
  },

  async updateProfile(fields) {
    const payload = buildMemberProfileUpdatePayload(fields)
    const response = await csrfRequest((token) =>
      client.patch(MEMBER_PROFILE_API_PATH, payload, {
        headers: { 'X-CSRF-Token': token },
      }),
    )

    return mapMemberProfileResponse(response)
  },

  async changePassword(fields) {
    const payload = buildMemberPasswordChangePayload(fields)
    const response = await csrfRequest((token) =>
      client.patch(MEMBER_CHANGE_PASSWORD_API_PATH, payload, {
        headers: { 'X-CSRF-Token': token },
      }),
    )

    return mapMemberPasswordChangeResponse(response)
  },
})

const memberProfileService = createMemberProfileService()

export const getMemberProfile = (options) =>
  memberProfileService.getProfile(options)

export const updateMemberProfile = (fields) =>
  memberProfileService.updateProfile(fields)

export const changeMemberPassword = (fields) =>
  memberProfileService.changePassword(fields)
