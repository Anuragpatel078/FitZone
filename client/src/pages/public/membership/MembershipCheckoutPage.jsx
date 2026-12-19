import { formatPrice } from '../../../utils/price'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  LockKeyhole,
  ShieldAlert,
} from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Button, StatusBadge } from '../../../components/ui'
import useAuth from '../../../context/useAuth'
import {
  createCheckoutOrderAttempt,
  verifyCheckoutPayment,
} from '../../../services/checkout.service'
import {
  canRetryPaymentVerification,
  isBlockedCheckout,
  getCheckoutOrderErrorMessage,
  getPaymentVerificationErrorMessage,
  validatePaymentVerificationRequest,
} from '../../../services/checkoutApiContract'
import {
  launchRazorpayCheckout,
  loadRazorpayCheckout,
} from '../../../services/razorpayCheckout.service'
import {
  getPublicMembershipPlanDetails,
} from '../../../services/publicMembership.service'
import {
  getPublicMembershipErrorMessage,
} from '../../../services/publicMembershipApiContract'
import { ROUTES } from '../../../routes/routeConfig'
import './MembershipCheckoutPage.css'

const formatOrderAmount = ({ amount, currency }) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount / 100)

function MembershipCheckoutPage() {
  const { planId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const signIn = () => navigate(ROUTES.login, { replace: true, state: { from: location } })
  const { user, isAuthenticated, isInitialized } = useAuth()
  const [planState, setPlanState] = useState({
    key: null,
    status: 'loading',
    plan: null,
    error: null,
  })
  const [retryCount, setRetryCount] = useState(0)
  const [orderState, setOrderState] = useState({
    key: null,
    status: 'idle',
    order: null,
    error: null,
  })
  const [paymentState, setPaymentState] = useState({
    key: null,
    status: 'idle',
    error: null,
    message: null,
    membership: null,
  })
  const [orderRequestState, setOrderRequestState] = useState({
    key: null,
    inFlight: false,
  })
  const [verificationRequestState, setVerificationRequestState] = useState({
    key: null,
    inFlight: false,
  })
  const [paymentDetailsState, setPaymentDetailsState] = useState({
    key: null,
    available: false,
  })
  const attemptRef = useRef(null)
  const inFlightRef = useRef(false)
  const paymentLaunchRef = useRef(false)
  const verificationInFlightRef = useRef(false)
  const callbackHandledRef = useRef(false)
  const currentOrderRef = useRef(null)
  const paymentDetailsRef = useRef(null)
  const requestKey = `${planId}|${retryCount}`

  useEffect(() => {
    let active = true

    getPublicMembershipPlanDetails(planId)
      .then(({ plan: loadedPlan }) => {
        if (active) {
          setPlanState({
            key: requestKey,
            status: 'ready',
            plan: loadedPlan,
            error: null,
          })
        }
      })
      .catch((error) => {
        if (active) {
          setPlanState({
            key: requestKey,
            status: error?.statusCode === 400 || error?.statusCode === 404
              ? 'unavailable'
              : 'error',
            plan: null,
            error,
          })
        }
      })

    return () => {
      active = false
    }
  }, [planId, retryCount, requestKey])

  useEffect(() => {
    attemptRef.current = null
    inFlightRef.current = false
    paymentLaunchRef.current = false
    verificationInFlightRef.current = false
    callbackHandledRef.current = false
    currentOrderRef.current = null
    paymentDetailsRef.current = null
  }, [planId])

  const currentPlanState = planState.key === requestKey ? planState : null
  const loadState = currentPlanState?.status ?? 'loading'
  const plan = currentPlanState?.plan ?? null
  const planLoadError = currentPlanState?.error ?? null
  const currentOrderState = orderState.key === planId
    ? orderState
    : { status: 'idle', order: null, error: null }
  const currentPaymentState = paymentState.key === planId
    ? paymentState
    : { status: 'idle', error: null, message: null, membership: null }
  const isOrderInFlight =
    orderRequestState.key === planId && orderRequestState.inFlight
  const isPaymentVerificationInFlight =
    verificationRequestState.key === planId
    && verificationRequestState.inFlight
  const hasPaymentDetails =
    paymentDetailsState.key === planId && paymentDetailsState.available
  const canCreateOrder =
    isInitialized && isAuthenticated && user?.role === 'user' && user.isEmailVerified === true

  function retryPlanLoad() {
    setRetryCount((count) => count + 1)
  }

  async function handlePaymentVerification(paymentDetails) {
    if (
      verificationInFlightRef.current
      || paymentDetailsRef.current !== paymentDetails
    ) {
      return
    }

    verificationInFlightRef.current = true
    setVerificationRequestState({ key: planId, inFlight: true })
    setPaymentState({
      key: planId,
      status: 'verifying',
      error: null,
      message: null,
      membership: null,
    })

    try {
      const result = await verifyCheckoutPayment(paymentDetails)

      if (paymentDetailsRef.current !== paymentDetails) {
        return
      }

      paymentDetailsRef.current = null
      setPaymentDetailsState({ key: planId, available: false })
      setPaymentState({
        key: planId,
        status: 'success',
        error: null,
        message: null,
        membership: result.membership,
        invoiceNumber: result.invoice.invoiceNumber,
      })
    } catch (error) {
      if (paymentDetailsRef.current !== paymentDetails) {
        return
      }

      if (error?.statusCode === 401) return signIn()
      const retryable = canRetryPaymentVerification(error)

      if (!retryable) {
        paymentDetailsRef.current = null
        setPaymentDetailsState({ key: planId, available: false })
      }

      setPaymentState({
        key: planId,
        status: retryable ? 'pending' : 'error',
        error,
        message: null,
        membership: null,
      })
    } finally {
      verificationInFlightRef.current = false
      setVerificationRequestState({ key: planId, inFlight: false })
    }
  }

  function handleRazorpaySuccess(order, callbackData) {
    if (
      callbackHandledRef.current
      || currentOrderRef.current !== order
    ) {
      return
    }

    callbackHandledRef.current = true

    try {
      const paymentDetails = validatePaymentVerificationRequest(callbackData)

      if (paymentDetails.razorpay_order_id !== order.id) {
        throw new Error('Razorpay returned a different order reference.')
      }

      paymentDetailsRef.current = paymentDetails
      setPaymentDetailsState({ key: planId, available: true })
      handlePaymentVerification(paymentDetails)
    } catch {
      paymentDetailsRef.current = null
      setPaymentDetailsState({ key: planId, available: false })
      setPaymentState({
        key: planId,
        status: 'pending',
        error: null,
        message: 'Razorpay returned incomplete payment details. The server has not confirmed the payment. Contact support if you believe you were charged.',
        membership: null,
      })
    }
  }

  function handleRazorpayFailure(order) {
    if (callbackHandledRef.current || currentOrderRef.current !== order) {
      return
    }

    callbackHandledRef.current = true
    paymentDetailsRef.current = null
    setPaymentDetailsState({ key: planId, available: false })
    setPaymentState({
      key: planId,
      status: 'error',
      error: null,
      message: 'Razorpay reported that this payment attempt did not complete. The server has not confirmed a payment and your membership is not active. Contact support if you believe you were charged.',
      membership: null,
    })
  }

  function handleRazorpayDismiss(order) {
    if (
      callbackHandledRef.current
      || currentOrderRef.current !== order
    ) {
      return
    }

    callbackHandledRef.current = true
    paymentLaunchRef.current = false
    currentOrderRef.current = null
    paymentDetailsRef.current = null
    setPaymentDetailsState({ key: planId, available: false })
    setPaymentState({
      key: planId,
      status: 'cancelled',
      error: null,
      message: 'Checkout was closed before the server confirmed a payment. Your membership is not active. Contact support if you believe you were charged.',
      membership: null,
    })
  }

  async function handleStartPayment({ newAttempt = false } = {}) {
    const retryDismissed = currentPaymentState.status === 'cancelled'
    if (
      inFlightRef.current
      || paymentLaunchRef.current
      || !plan
      || !canCreateOrder
      || (currentOrderState.status === 'created' && !retryDismissed)
    ) {
      return
    }

    if (newAttempt) {
      attemptRef.current = null
    }

    inFlightRef.current = true
    setOrderRequestState({ key: planId, inFlight: true })
    callbackHandledRef.current = false
    setPaymentState({
      key: planId,
      status: 'sdk-loading',
      error: null,
      message: null,
      membership: null,
    })

    let phase = 'sdk'

    try {
      const Razorpay = await loadRazorpayCheckout()
      setPaymentState({
        key: planId,
        status: 'creating-order',
        error: null,
        message: null,
        membership: null,
      })

      phase = 'order'
      let attempt = attemptRef.current

      if (!attempt) {
        attempt = createCheckoutOrderAttempt(plan.id)
        attemptRef.current = attempt
      }

      const order = retryDismissed
        ? { ...currentOrderState.order }
        : (await attempt.submit()).order

      if (attemptRef.current !== attempt) {
        return
      }

      currentOrderRef.current = order
      setOrderState({
        key: planId,
        status: 'created',
        order,
        error: null,
      })
      setPaymentState({
        key: planId,
        status: 'awaiting-payment',
        error: null,
        message: null,
        membership: null,
      })

      phase = 'launch'
      paymentLaunchRef.current = true
      launchRazorpayCheckout({
        Razorpay,
        order,
        keyId: order.keyId,
        user,
        planName: plan.name,
        onSuccess: (callbackData) =>
          handleRazorpaySuccess(order, callbackData),
        onFailure: () => handleRazorpayFailure(order),
        onDismiss: () => handleRazorpayDismiss(order),
      })
    } catch (error) {
      if (phase === 'sdk') {
        setPaymentState({
          key: planId,
          status: 'error',
          error: null,
          message: 'Secure payment checkout could not be loaded. Check your connection or browser settings and retry.',
          membership: null,
        })
      } else if (phase === 'order') {
        if (error?.statusCode === 401) return signIn()
        setOrderState({
          key: planId,
          status: 'error',
          order: null,
          error,
        })
        setPaymentState({
          key: planId,
          status: 'idle',
          error: null,
          message: null,
          membership: null,
        })
      } else {
        paymentLaunchRef.current = true
        setPaymentState({
          key: planId,
          status: 'pending',
          error: null,
          message: 'The server created an order, but checkout could not be opened. No payment has been confirmed. Do not start another order; contact support if needed.',
          membership: null,
        })
      }
    } finally {
      inFlightRef.current = false
      setOrderRequestState({ key: planId, inFlight: false })
    }
  }

  function retryOrderCreation() {
    const newAttempt = currentOrderState.error?.statusCode === 409
    handleStartPayment({ newAttempt })
  }

  function retryPaymentVerification() {
    const paymentDetails = paymentDetailsRef.current

    if (paymentDetails) {
      handlePaymentVerification(paymentDetails)
    }
  }

  const orderRetryable =
    currentOrderState.status === 'error'
    && (
      !currentOrderState.error?.statusCode
      || currentOrderState.error.statusCode >= 500
      || (currentOrderState.error.statusCode === 409 && !isBlockedCheckout(currentOrderState.error))
    )
  const verificationRetryable =
    currentPaymentState.status === 'pending'
    && hasPaymentDetails
    && canRetryPaymentVerification(currentPaymentState.error)

  const paymentStatusLabel = {
    'sdk-loading': 'Loading checkout',
    'creating-order': 'Creating order',
    'awaiting-payment': 'Payment pending',
    verifying: 'Verifying payment',
    pending: 'Verification pending',
    success: 'Membership active',
    cancelled: 'Checkout closed',
    error: 'Payment not confirmed',
  }[currentPaymentState.status]

  const paymentStateMessage = currentPaymentState.error
    ? getPaymentVerificationErrorMessage(currentPaymentState.error)
    : currentPaymentState.message

  return (
    <main className="membership-checkout-page">
      <div className="landing-container membership-checkout-page__container">
        <div className="membership-checkout-page__topbar">
          <Link to={ROUTES.home} className="landing-brand">
            <span className="landing-brand__mark" aria-hidden="true">
              F
            </span>
            <span>FITZONE</span>
          </Link>
          <div className="membership-checkout-page__topbar-actions">
            <Link
              to={ROUTES.membershipPlans}
              className="membership-checkout-page__back"
            >
              <ArrowLeft size={18} aria-hidden="true" />
              Back to plans
            </Link>
            <StatusBadge tone="primary">
              <LockKeyhole size={14} aria-hidden="true" />
              Secure checkout
            </StatusBadge>
          </div>
        </div>

        <header className="membership-checkout-page__header">
          <span className="landing-eyebrow">Membership enrollment</span>
          <h1>Review your membership.</h1>
          <p>
            Your payment is confirmed only after FITZONE verifies it with the
            server. A checkout callback alone will never activate membership.
          </p>
        </header>

        {loadState === 'loading' ? (
          <div
            className="membership-checkout-page__state"
            role="status"
            aria-live="polite"
          >
            Loading membership plan...
          </div>
        ) : null}

        {loadState === 'error' ? (
          <div
            className="membership-checkout-page__state membership-checkout-page__state--error"
            role="alert"
          >
            <p>{getPublicMembershipErrorMessage(planLoadError, 'detail')}</p>
            <Button
              type="button"
              variant="secondary"
              onClick={retryPlanLoad}
            >
              Try again
            </Button>
          </div>
        ) : null}

        {loadState === 'unavailable' ? (
          <div className="membership-checkout-page__state">
            <h2>Membership plan unavailable.</h2>
            <p>
              {getPublicMembershipErrorMessage(planLoadError, 'detail')}
            </p>
            <Link
              to={ROUTES.membershipPlans}
              className="button button--primary"
            >
              Browse plans
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        ) : null}

        {loadState === 'ready' && plan ? (
          <div className="membership-checkout-page__grid">
            <div className="membership-checkout-page__main">
              <section className="membership-checkout-card">
                <header className="membership-checkout-card__header">
                  <div>
                    <span className="landing-eyebrow">
                      Step 01 · Plan selection
                    </span>
                    <h2>Selected membership plan</h2>
                  </div>
                  <StatusBadge tone={plan.isActive ? 'success' : 'error'}>
                    {plan.isActive ? 'Available' : 'Unavailable'}
                  </StatusBadge>
                </header>

                <div className="membership-checkout-plan">
                  <div>
                    <h3>{plan.name}</h3>
                    <p>{plan.description}</p>
                  </div>
                  <div className="membership-checkout-plan__price">
                    <strong>
                      {Number.isFinite(plan.price) && plan.price >= 0
                        ? formatPrice(plan.price)
                        : 'Price unavailable'}
                    </strong>
                    <span>/ {plan.durationLabel}</span>
                  </div>
                </div>

                <div className="membership-checkout-benefits">
                  <h3>Plan benefits</h3>
                  <ul>
                    {plan.features.map((feature) => (
                      <li key={feature}>
                        <CheckCircle2 size={17} aria-hidden="true" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>

              <section className="membership-checkout-card">
                <header className="membership-checkout-card__header">
                  <div>
                    <span className="landing-eyebrow">
                      Step 02 · Member account
                    </span>
                    <h2>Signed-in member</h2>
                  </div>
                  {isInitialized && isAuthenticated ? (
                    <StatusBadge tone="success">Signed in</StatusBadge>
                  ) : null}
                </header>

                {!isInitialized ? (
                  <p
                    className="membership-checkout-page__account-status"
                    role="status"
                  >
                    Checking for an existing account session...
                  </p>
                ) : null}

                {isInitialized && !isAuthenticated ? (
                  <div className="membership-checkout-account">
                    <p>
                      Sign in with a member account to create an order. Member
                      identity is taken from your authenticated account.
                    </p>
                    <Link
                      to={ROUTES.login} state={{ from: location }}
                      className="button button--secondary"
                    >
                      Sign in
                    </Link>
                  </div>
                ) : null}

                {isInitialized && isAuthenticated && user?.role !== 'user' ? (
                  <p
                    className="membership-checkout-page__account-status"
                    role="alert"
                  >
                    Membership orders are available to member accounts only.
                  </p>
                ) : null}

                {user?.role === 'user' && !user.isEmailVerified ? (
                  <div className="membership-checkout-account">
                    <p>Verify your email before purchasing a membership.</p>
                    <Link to={ROUTES.verifyEmail} className="button button--secondary"
                      state={{ from: location, verificationRequired: true, email: user.email }}>
                      Verify email
                    </Link>
                  </div>
                ) : null}

                {canCreateOrder ? (
                  <div className="membership-checkout-account">
                    <dl>
                      <div>
                        <dt>Name</dt>
                        <dd>{user.name || 'Member account'}</dd>
                      </div>
                      <div>
                        <dt>Email</dt>
                        <dd>{user.email}</dd>
                      </div>
                    </dl>
                    <p>
                      These details are prefilled from your signed-in account.
                      Payment identity is still verified by the server.
                    </p>
                  </div>
                ) : null}
              </section>

              <section className="membership-checkout-card membership-checkout-payment">
                <header className="membership-checkout-card__header">
                  <div>
                    <span className="landing-eyebrow">
                      Step 03 · Payment
                    </span>
                    <h2>
                      {currentPaymentState.status === 'success'
                        ? 'Membership activated'
                        : currentPaymentState.status === 'verifying'
                          ? 'Verifying payment'
                          : 'Secure Razorpay checkout'}
                    </h2>
                  </div>
                  {currentPaymentState.status === 'success'
                    ? <CheckCircle2 size={22} aria-hidden="true" />
                    : <ShieldAlert size={22} aria-hidden="true" />}
                </header>

                {currentPaymentState.status === 'success' ? (
                  <div
                    className="membership-checkout-order membership-checkout-order--success"
                    role="status"
                    aria-live="polite"
                  >
                    <p className="membership-checkout-order__notice">
                      Payment verified by FITZONE. Your membership is active.
                    </p>
                    <Link
                      to={ROUTES.memberDashboard}
                      className="button button--primary"
                    >
                      Go to member dashboard
                    </Link>
                    {currentPaymentState.invoiceNumber ? (
                      <Link
                        to={ROUTES.invoiceDetail.replace(
                          ':invoiceNumber',
                          encodeURIComponent(currentPaymentState.invoiceNumber),
                        )}
                        className="button button--secondary"
                      >
                        View or print invoice
                      </Link>
                    ) : null}
                  </div>
                ) : (
                  <>
                    <p>
                      Razorpay receives only the server-created order. Payment
                      status and membership activation are confirmed by the
                      backend.
                    </p>

                    {paymentStatusLabel ? (
                      <p
                        className="membership-checkout-page__account-status"
                        role={['verifying', 'sdk-loading', 'creating-order'].includes(
                          currentPaymentState.status,
                        ) ? 'status' : 'note'}
                        aria-live="polite"
                      >
                        {paymentStatusLabel}
                      </p>
                    ) : null}

                    {currentPaymentState.status === 'pending'
                      || currentPaymentState.status === 'error'
                      || currentPaymentState.status === 'cancelled' ? (
                        <p
                          className="membership-checkout-page__form-feedback membership-checkout-page__form-feedback--error"
                          role="alert"
                        >
                          {paymentStateMessage}
                        </p>
                      ) : null}

                    {currentOrderState.status === 'error' ? (
                      <p
                        className="membership-checkout-page__form-feedback membership-checkout-page__form-feedback--error"
                        role="alert"
                      >
                        {getCheckoutOrderErrorMessage(currentOrderState.error)}
                      </p>
                    ) : null}

                    {currentPaymentState.status === 'pending'
                      && !verificationRetryable ? (
                        <p>
                          Do not make another payment from this page. Contact
                          support if you believe a charge was made.
                        </p>
                      ) : null}

                    {currentPaymentState.status === 'pending'
                      && verificationRetryable ? (
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={isPaymentVerificationInFlight}
                          onClick={retryPaymentVerification}
                        >
                          Retry payment verification
                        </Button>
                      ) : null}

                    {currentPaymentState.error?.statusCode === 401
                      || currentOrderState.error?.statusCode === 401 ? (
                      <Link
                        to={ROUTES.login} state={{ from: location }}
                        className="button button--secondary"
                      >
                        Sign in again
                      </Link>
                    ) : null}

                    {canCreateOrder
                      && currentOrderState.status !== 'created'
                      && currentPaymentState.status !== 'sdk-loading'
                      && currentPaymentState.status !== 'creating-order'
                      && currentOrderState.status !== 'error'
                      && !orderRetryable ? (
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={!plan.isActive || isOrderInFlight}
                          onClick={() => handleStartPayment()}
                        >
                          {currentPaymentState.status === 'error'
                            ? 'Retry secure checkout'
                            : 'Pay with Razorpay'}
                        </Button>
                      ) : null}

                    {canCreateOrder && currentPaymentState.status === 'cancelled' ? (
                      <Button type="button" variant="secondary" disabled={isOrderInFlight}
                        onClick={() => handleStartPayment()}>
                        Retry payment
                      </Button>
                    ) : null}

                    {canCreateOrder && orderRetryable ? (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={isOrderInFlight}
                        onClick={retryOrderCreation}
                      >
                        {currentOrderState.error.statusCode === 409
                          ? 'Start a new checkout attempt'
                          : 'Retry order creation'}
                      </Button>
                    ) : null}

                    {currentOrderState.status === 'created' ? (
                      <div className="membership-checkout-order">
                        <dl>
                          <div>
                            <dt>Order reference</dt>
                            <dd><code>{currentOrderState.order.id}</code></dd>
                          </div>
                          <div>
                            <dt>Order amount</dt>
                            <dd>
                              {formatOrderAmount(currentOrderState.order)}
                              {' '}
                              ({currentOrderState.order.currency})
                            </dd>
                          </div>
                        </dl>
                      </div>
                    ) : null}
                  </>
                )}
              </section>
            </div>

            <aside className="membership-checkout-summary">
              <header>
                <span className="landing-eyebrow">INR billing preview</span>
                <h2>Order summary</h2>
              </header>
              <div className="membership-checkout-summary__line">
                <span>Selected plan</span>
                <strong>{plan.name}</strong>
              </div>
              <div className="membership-checkout-summary__line">
                <span>Duration</span>
                <strong>{plan.durationLabel}</strong>
              </div>
              <div className="membership-checkout-summary__total">
                <span>
                  {currentOrderState.order ? 'Server order amount' : 'Listed plan price'}
                </span>
                <strong>
                  {currentOrderState.order
                    ? formatOrderAmount(currentOrderState.order)
                    : Number.isFinite(plan.price) && plan.price >= 0
                      ? formatPrice(plan.price)
                      : 'Unavailable'}
                </strong>
              </div>
              <p className="membership-checkout-summary__notice">
                {currentOrderState.order
                  ? `Server order reference: ${currentOrderState.order.id}.`
                  : 'The server resolves the final amount when creating your order.'}
              </p>
              <p className="membership-checkout-summary__disabled" role="note">
                Membership becomes active only after server-side payment
                verification.
              </p>
              <Link
                to={ROUTES.membershipPlans}
                className="membership-checkout-page__change-plan"
              >
                <ArrowLeft size={16} aria-hidden="true" />
                Change plan
              </Link>
            </aside>
          </div>
        ) : null}
      </div>
    </main>
  )
}

export default MembershipCheckoutPage
