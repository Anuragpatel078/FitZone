import { randomBytes } from "crypto";
import mongoose from "mongoose";
import Gym from "../models/Gym.js";
import Invoice from "../models/Invoice.js";
import Membership from "../models/Membership.js";
import MembershipPlan from "../models/MembershipPlan.js";
import Payment from "../models/Payment.js";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";

const PAYMENT_PROJECTION =
  "_id user membership amount currency status razorpayPaymentId createdAt";
const INVOICE_PROJECTION =
  "user membership gym payment paymentReference status invoiceNumber currency amount discount tax total lines billingSnapshot issuedAt";
const INVOICE_NUMBER_PATTERN = /^[A-Z0-9][A-Z0-9-]{0,31}$/i;

const createInvoiceNumber = (issuedAt) =>
  `FZ-${issuedAt.getUTCFullYear()}-${randomBytes(12)
    .toString("hex")
    .toUpperCase()}`;

const withSession = (query, session) => {
  if (session && typeof query.session === "function") {
    query = query.session(session);
  }

  return query;
};

const readQuery = (query, projection, session) =>
  withSession(query.select(projection), session).lean();

const toAddressSnapshot = (address) => {
  if (
    !address
    || !address.line1
    || !address.city
    || !address.state
    || !address.postalCode
    || !address.country
  ) {
    throw new ApiError(
      409,
      "Gym billing address is incomplete. Contact the gym before retrying."
    );
  }

  return {
    line1: address.line1,
    ...(address.line2 ? { line2: address.line2 } : {}),
    city: address.city,
    state: address.state,
    postalCode: address.postalCode,
    country: address.country,
  };
};

const validatePaymentAmount = (payment) => {
  if (
    !Number.isFinite(payment.amount)
    || payment.amount <= 0
    || Math.round(payment.amount * 100) / 100 !== payment.amount
    || !/^[A-Z]{3}$/.test(payment.currency)
  ) {
    throw new ApiError(409, "Verified payment details cannot be invoiced.");
  }
};

const serializeInvoice = (invoice) => {
  if (
    !Array.isArray(invoice.lines)
    || !invoice.billingSnapshot?.billedTo
    || !invoice.billingSnapshot?.billedBy?.address
    || !invoice.billingSnapshot?.membership
  ) {
    throw new ApiError(
      409,
      "This legacy invoice does not contain a complete printable billing snapshot."
    );
  }

  return {
    invoiceNumber: invoice.invoiceNumber,
    paymentReference: invoice.paymentReference,
    status: invoice.status ?? "paid",
    currency: invoice.currency,
    amount: invoice.amount,
    discount: invoice.discount,
    tax: invoice.tax,
    total: invoice.total,
    lines: invoice.lines.map((line) => ({
      description: line.description,
      quantity: line.quantity,
      amount: line.amount,
      discount: line.discount,
      tax: line.tax,
      total: line.total,
    })),
    billingSnapshot: {
      billedTo: {
        name: invoice.billingSnapshot.billedTo.name,
        email: invoice.billingSnapshot.billedTo.email,
        phone: invoice.billingSnapshot.billedTo.phone ?? null,
      },
      billedBy: {
        gymName: invoice.billingSnapshot.billedBy.gymName,
        email: invoice.billingSnapshot.billedBy.email ?? null,
        phone: invoice.billingSnapshot.billedBy.phone ?? null,
        address: {
          line1: invoice.billingSnapshot.billedBy.address.line1,
          line2: invoice.billingSnapshot.billedBy.address.line2 ?? null,
          city: invoice.billingSnapshot.billedBy.address.city,
          state: invoice.billingSnapshot.billedBy.address.state,
          postalCode: invoice.billingSnapshot.billedBy.address.postalCode,
          country: invoice.billingSnapshot.billedBy.address.country,
        },
      },
      membership: {
        planName: invoice.billingSnapshot.membership.planName,
        startDate: invoice.billingSnapshot.membership.startDate,
        endDate: invoice.billingSnapshot.membership.endDate,
      },
      taxTreatment: invoice.billingSnapshot.taxTreatment,
    },
    issuedAt: invoice.issuedAt,
  };
};

export const createInvoiceService = ({
  GymModel = Gym,
  InvoiceModel = Invoice,
  MembershipModel = Membership,
  MembershipPlanModel = MembershipPlan,
  PaymentModel = Payment,
  UserModel = User,
  mongooseInstance = mongoose,
  now = () => new Date(),
  invoiceNumberFactory = createInvoiceNumber,
} = {}) => {
  const findInvoice = (filter, session) =>
    readQuery(
      InvoiceModel.findOne(filter),
      INVOICE_PROJECTION,
      session
    );

  const createForPayment = async (paymentId, session) => {
    const payment = await readQuery(
      PaymentModel.findOne({ _id: paymentId, status: "completed" }),
      PAYMENT_PROJECTION,
      session
    );

    if (
      !payment
      || typeof payment.razorpayPaymentId !== "string"
      || !payment.razorpayPaymentId
    ) {
      throw new ApiError(
        409,
        "Only a server-verified completed payment can be invoiced."
      );
    }

    const existing = await findInvoice({ payment: payment._id }, session);
    if (existing) {
      return serializeInvoice(existing);
    }

    validatePaymentAmount(payment);

    const membership = await readQuery(
      MembershipModel.findOne({
        _id: payment.membership,
        user: payment.user,
        status: "active",
      }),
      "_id user gym membershipPlan startDate endDate status",
      session
    );
    if (!membership) {
      throw new ApiError(
        409,
        "The verified payment does not have an active membership."
      );
    }

    const [member, gym, plan] = await Promise.all([
      readQuery(
        UserModel.findOne({ _id: payment.user, role: "user" }),
        "name email phone",
        session
      ),
      readQuery(
        GymModel.findOne({ _id: membership.gym }),
        "name contactInfo address",
        session
      ),
      readQuery(
        MembershipPlanModel.findOne({
          _id: membership.membershipPlan,
          gym: membership.gym,
        }),
        "name",
        session
      ),
    ]);

    if (!member?.name || !member.email || !gym?.name || !plan?.name) {
      throw new ApiError(
        409,
        "Invoice billing information is incomplete. Contact the gym."
      );
    }

    const issuedAt = new Date(now());
    if (Number.isNaN(issuedAt.getTime())) {
      throw new ApiError(500, "Invoice issue date could not be determined.");
    }

    const invoiceData = {
      user: payment.user,
      membership: membership._id,
      gym: membership.gym,
      payment: payment._id,
      paymentReference: payment.razorpayPaymentId,
      invoiceNumber: invoiceNumberFactory(issuedAt),
      currency: payment.currency,
      amount: payment.amount,
      discount: 0,
      tax: 0,
      total: payment.amount,
      lines: [{
        description: `${plan.name} membership`,
        quantity: 1,
        amount: payment.amount,
        discount: 0,
        tax: 0,
        total: payment.amount,
      }],
      billingSnapshot: {
        billedTo: {
          name: member.name,
          email: member.email,
          ...(member.phone ? { phone: member.phone } : {}),
        },
        billedBy: {
          gymName: gym.name,
          ...(gym.contactInfo?.email
            ? { email: gym.contactInfo.email }
            : {}),
          ...(gym.contactInfo?.phone
            ? { phone: gym.contactInfo.phone }
            : {}),
          address: toAddressSnapshot(gym.address),
        },
        membership: {
          planName: plan.name,
          startDate: membership.startDate,
          endDate: membership.endDate,
        },
        taxTreatment: "not_configured",
      },
      issuedAt,
    };

    if (!INVOICE_NUMBER_PATTERN.test(invoiceData.invoiceNumber)) {
      throw new ApiError(500, "Invoice number could not be generated.");
    }

    const [invoice] = await InvoiceModel.create(
      [invoiceData],
      session ? { session } : undefined
    );

    return serializeInvoice(invoice);
  };

  const ensureInvoiceForPayment = async ({ paymentId, session } = {}) => {
    if (!paymentId) {
      throw new ApiError(400, "A payment reference is required.");
    }

    if (session) {
      return createForPayment(paymentId, session);
    }

    let activeSession;
    try {
      activeSession = await mongooseInstance.startSession();
      if (typeof activeSession.withTransaction !== "function") {
        throw new ApiError(
          503,
          "Invoice recovery requires safe database transactions."
        );
      }

      let invoice;
      await activeSession.withTransaction(async () => {
        invoice = await createForPayment(paymentId, activeSession);
      });

      if (!invoice) {
        throw new ApiError(503, "Invoice recovery could not be confirmed.");
      }

      return invoice;
    } catch (error) {
      if (error?.code === 11000) {
        const existing = await findInvoice({ payment: paymentId });
        if (existing) {
          return serializeInvoice(existing);
        }
      }

      throw error;
    } finally {
      if (activeSession) {
        await activeSession.endSession();
      }
    }
  };

  const getInvoiceForMember = async (memberId, invoiceNumber) => {
    const invoice = await findInvoice({
      user: memberId,
      invoiceNumber,
    });

    if (!invoice) {
      throw new ApiError(404, "Invoice not found.");
    }

    return serializeInvoice(invoice);
  };

  const getInvoiceForOwner = async (ownerId, invoiceNumber) => {
    const invoice = await findInvoice({ invoiceNumber });

    if (!invoice) {
      throw new ApiError(404, "Invoice not found.");
    }

    const ownedGym = await GymModel.exists({
      _id: invoice.gym,
      owner: ownerId,
    });

    if (!ownedGym) {
      throw new ApiError(404, "Invoice not found.");
    }

    return serializeInvoice(invoice);
  };

  return {
    ensureInvoiceForPayment,
    getInvoiceForMember,
    getInvoiceForOwner,
  };
};

const invoiceService = createInvoiceService();

export default invoiceService;
