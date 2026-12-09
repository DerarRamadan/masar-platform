import { z, type ZodError, type ZodErrorMap } from 'zod';

/**
 * Global 100% Arabic Zod error map — guarantees ZERO English Zod default strings
 * ever reach users or API responses.
 */
export const masarArabicZodErrorMap: ZodErrorMap = (issue, ctx) => {
  switch (issue.code) {
    case z.ZodIssueCode.invalid_type:
      if (issue.received === 'undefined' || issue.received === 'null') {
        return { message: 'هذا الحقل مطلوب ولا يمكن تركه فارغاً.' };
      }
      if (issue.expected === 'number') {
        return { message: 'يرجى إدخال قيمة رقمية صالحة.' };
      }
      if (issue.expected === 'boolean') {
        return { message: 'يرجى اختيار قيمة منطقية صحيحة.' };
      }
      if (issue.expected === 'array') {
        return { message: 'يرجى تقديم قائمة صالحة من العناصر.' };
      }
      return { message: 'نوع القيمة المدخلة غير صالح.' };

    case z.ZodIssueCode.invalid_string:
      if (issue.validation === 'email') {
        return { message: 'يرجى إدخال بريد إلكتروني صالح (مثال: name@zu.edu.ly).' };
      }
      if (issue.validation === 'url') {
        return { message: 'يرجى إدخال رابط إلكتروني صحيح يبدأ بـ https://' };
      }
      return { message: 'تنسيق النص المدخل غير صحيح.' };

    case z.ZodIssueCode.too_small:
      if (issue.type === 'string') {
        if (issue.minimum <= 1) {
          return { message: 'هذا الحقل مطلوب ولا يمكن تركه فارغاً.' };
        }
        return { message: `يجب أن يحتوي هذا الحقل على ${issue.minimum} أحرف على الأقل.` };
      }
      if (issue.type === 'number') {
        if (issue.minimum === 0) {
          return { message: 'القيمة لا يمكن أن تكون سالبة.' };
        }
        return { message: `القيمة يجب أن تكون ${issue.minimum} على الأقل.` };
      }
      if (issue.type === 'array') {
        return { message: `يجب اختيار ${issue.minimum} عناصر على الأقل.` };
      }
      return { message: 'القيمة المدخلة أقل من الحد المسموح.' };

    case z.ZodIssueCode.too_big:
      if (issue.type === 'string') {
        return { message: `تجاوز النص الحد الأقصى المسموح (${issue.maximum} حرفاً).` };
      }
      if (issue.type === 'number') {
        return { message: `القيمة تتجاوز الحد الأقصى المسموح (${issue.maximum}).` };
      }
      if (issue.type === 'array') {
        return { message: `الحد الأقصى المسموح هو ${issue.maximum} عناصر.` };
      }
      return { message: 'القيمة المدخلة أكبر من الحد المسموح.' };

    case z.ZodIssueCode.invalid_enum_value:
    case z.ZodIssueCode.invalid_literal:
      return { message: 'الخيار المحدد غير معتمد ضمن القائمة المتاحة.' };

    case z.ZodIssueCode.not_multiple_of:
      return { message: 'يجب إدخال رقم صحيح مطابق للخطوة المطلوبة.' };

    case z.ZodIssueCode.custom:
      return { message: issue.message ?? 'البيانات المدخلة غير مستوفية للشروط الأكاديمية.' };

    default:
      if (/^[A-Za-z]/.test(ctx.defaultError)) {
        return { message: 'البيانات المدخلة غير صالحة، يرجى المراجعة والمحاولة مجدداً.' };
      }
      return { message: ctx.defaultError };
  }
};

z.setErrorMap(masarArabicZodErrorMap);

// ============================================================================
// REUSABLE STRICT ARABIC PRIMITIVES
// ============================================================================

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB

export const trimmedRequiredString = (label: string, min = 1, max = 500) =>
  z
    .string({
      required_error: `حقل ${label} مطلوب ولا يمكن تركه فارغاً.`,
      invalid_type_error: `حقل ${label} يجب أن يكون نصاً صالحاً.`,
    })
    .trim()
    .min(min, min === 1 ? `حقل ${label} مطلوب ولا يمكن تركه فارغاً.` : `حقل ${label} يجب أن يحتوي على ${min} أحرف على الأقل.`)
    .max(max, `حقل ${label} يتجاوز الحد الأقصى المسموح (${max} حرفاً).`);

export const arabicEmailSchema = z
  .string({ required_error: 'البريد الإلكتروني الجامعي مطلوب.' })
  .trim()
  .toLowerCase()
  .min(1, 'البريد الإلكتروني الجامعي مطلوب ولا يمكن تركه فارغاً.')
  .email('يرجى إدخال بريد إلكتروني صالح (مثال: name@zu.edu.ly).');

export const libyanNationalIdSchema = z
  .string({ required_error: 'الرقم الوطني الليبي مطلوب.' })
  .trim()
  .regex(
    /^[12]\d{11}$/,
    'الرقم الوطني الليبي يجب أن يتكون من 12 رقماً صحيحاً ويبدأ بـ 1 أو 2.'
  );

export const libyanPhoneSchema = z
  .string({ required_error: 'رقم الهاتف / واتساب مطلوب.' })
  .trim()
  .regex(
    /^(\+218|00218|0)?9[1-5]\d{7}$/,
    'يرجى إدخال رقم هاتف/واتساب ليبي صالح (مثال: +218912345678 أو 0912345678).'
  );

export const isoDateSchema = z
  .string({ required_error: 'التاريخ مطلوب.' })
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'يرجى اختيار تاريخ صحيح بصيغة YYYY-MM-DD.');

export const timeHHmmSchema = z
  .string({ required_error: 'الوقت مطلوب.' })
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'يرجى تحديد وقت صالح بصيغة HH:MM.');

export const gradeScoreSchema = z
  .number({
    required_error: 'الدرجة مطلوبة.',
    invalid_type_error: 'الدرجة يجب أن تكون رقماً صحيحاً.',
  })
  .min(0, 'الدرجة لا يمكن أن تكون أقل من 0.')
  .max(100, 'الدرجة لا يمكن أن تتجاوز 100.');

export const driveUrlSchema = z
  .string({ required_error: 'رابط Google Drive مطلوب.' })
  .trim()
  .url('يرجى إدخال رابط إلكتروني صالح.')
  .refine(
    (val) => {
      try {
        const parsed = new URL(val);
        return (
          parsed.protocol === 'https:' &&
          (parsed.hostname === 'drive.google.com' || parsed.hostname === 'docs.google.com')
        );
      } catch {
        return false;
      }
    },
    'يرجى إدخال رابط Google Drive صحيح يبدأ بـ https://drive.google.com/ أو https://docs.google.com/'
  );

export const preferredDateSlotInputSchema = z
  .object({
    date: isoDateSchema,
    startTime: timeHHmmSchema,
    endTime: timeHHmmSchema,
  })
  .superRefine((slot, ctx) => {
    if (slot.endTime <= slot.startTime) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endTime'],
        message: 'وقت الانتهاء يجب أن يكون بعد وقت البداية.',
      });
    }
  });

// ============================================================================
// AUTH, PROFILE & PREFERENCES SCHEMAS
// ============================================================================

export const loginInputSchema = z.object({
  email: arabicEmailSchema,
  password: trimmedRequiredString('كلمة المرور', 4, 128),
});
export type LoginInput = z.infer<typeof loginInputSchema>;

export const resetPasswordInputSchema = z.object({
  email: arabicEmailSchema,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordInputSchema>;

export const changePasswordInputSchema = z.object({
  userId: z.string().trim().min(1, 'معرف المستخدم مطلوب.').optional(),
  currentPassword: trimmedRequiredString('كلمة المرور الحالية', 4, 128),
  newPassword: trimmedRequiredString('كلمة المرور الجديدة', 8, 128),
});
export type ChangePasswordPayload = z.infer<typeof changePasswordInputSchema>;

export const updateProfileInputSchema = z.object({
  userId: z.string().trim().min(1).optional(),
  fullName: trimmedRequiredString('الاسم الكامل', 3, 120).optional(),
  email: arabicEmailSchema.optional(),
  phone: libyanPhoneSchema.optional(),
  whatsapp: libyanPhoneSchema.optional(),
  bio: z.string().trim().max(1000, 'النبذة تتجاوز 1000 حرف.').optional(),
  fontSizeScale: z.enum(['100', '112.5', '125']).optional(),
  specializations: z
    .array(trimmedRequiredString('الوسم التخصصي', 2, 80))
    .max(5, 'الحد الأقصى للوسوم التخصصية هو 5 وسوم.')
    .optional(),
  externalActiveCount: z
    .number({ invalid_type_error: 'عدد الإشرافات الخارجية يجب أن يكون رقماً.' })
    .int('عدد الإشرافات الخارجية يجب أن يكون رقماً صحيحاً.')
    .min(0, 'عدد الإشرافات الخارجية لا يمكن أن يكون سالباً.')
    .max(15, 'عدد الإشرافات الخارجية يتجاوز الحد الأقصى المسموح.')
    .optional(),
  externalUniversities: z.array(trimmedRequiredString('اسم الجامعة', 2, 120)).optional(),
});
export type UpdateProfilePayload = z.infer<typeof updateProfileInputSchema>;

export const updatePreferencesInputSchema = z.object({
  userId: z.string().trim().min(1).optional(),
  fontScale: z.enum(['100', '112.5', '125']).optional(),
  fontSizeScale: z.enum(['100', '112.5', '125']).optional(),
  emailAlerts: z.boolean().optional(),
  whatsappAlerts: z.boolean().optional(),
  deadlineReminders: z.boolean().optional(),
});

export const addUserDocumentInputSchema = z.object({
  userId: z.string().trim().min(1).optional(),
  title: trimmedRequiredString('عنوان المستند', 2, 180),
  category: trimmedRequiredString('تصنيف المستند', 2, 80),
  fileName: trimmedRequiredString('اسم الملف', 2, 200),
  sizeLabel: trimmedRequiredString('حجم الملف', 2, 40),
  fileSizeBytes: z
    .number()
    .int()
    .min(0, 'حجم الملف لا يمكن أن يكون سالباً.')
    .max(MAX_UPLOAD_BYTES, 'حجم الملف يتجاوز الحد الأقصى المسموح به (20 ميجابايت).')
    .optional(),
  formCode: z.string().trim().max(40).optional(),
});

// ============================================================================
// THESES, SUPERVISION, VERSIONS, COMMENTS, FORM 6 & FORM 10 SCHEMAS
// ============================================================================

export const createThesisProposalInputSchema = z.object({
  title: trimmedRequiredString('عنوان خطة البحث', 8, 250),
  abstract: trimmedRequiredString('الملخص البحثي', 20, 3000),
  keywords: z
    .array(trimmedRequiredString('الكلمة المفتاحية', 2, 80))
    .min(1, 'يرجى إضافة كلمة مفتاحية واحدة على الأقل.'),
  studentId: trimmedRequiredString('معرف الطالب', 2, 80),
  preferredSupervisorId: z.string().trim().min(1).nullable().optional(),
  rankedSupervisorIds: z.array(z.string().trim().min(1)).max(3, 'يمكن اختيار 3 رغبات كحد أقصى.').optional(),
});

export const assignSupervisorInputSchema = z.object({
  supervisorId: trimmedRequiredString('المشرف الأكاديمي', 2, 80),
  coSupervisorId: z.string().trim().min(1).nullable().optional(),
});

export const bulkAssignSupervisorInputSchema = z.object({
  thesisIds: z
    .array(trimmedRequiredString('معرف الرسالة', 2, 80))
    .min(1, 'يرجى تحديد رسالة علمية واحدة على الأقل.'),
  supervisorId: trimmedRequiredString('المشرف الأكاديمي', 2, 80),
});

export const updateThesisStatusInputSchema = z.object({
  status: z.enum(['active', 'frozen', 'completed', 'withdrawn']),
});

export const toggleForm6FreezeInputSchema = z.object({
  reason: z.string().trim().max(400, 'سبب إيقاف القيد يتجاوز 400 حرف.').optional(),
});

export const form10CriteriaScoresSchema = z.object({
  literatureReview: gradeScoreSchema,
  methodology: gradeScoreSchema,
  implementation: gradeScoreSchema,
  writingQuality: gradeScoreSchema,
  attendance: gradeScoreSchema,
  scheduleAdherence: gradeScoreSchema,
});

export const submitForm10InputSchema = z.object({
  facultyId: z.string().trim().min(1, 'معرف المشرف مطلوب.').optional(),
  monthLabel: trimmedRequiredString('الفترة / الفصل الدراسي', 2, 80),
  decision: z.enum([
    'excellent_progress',
    'good_progress',
    'minor_revisions',
    'needs_attention',
    'warning_issued',
    'recommend_freeze',
  ]),
  notes: trimmedRequiredString('الملاحظات التقييمية', 5, 2000),
  criteriaScores: form10CriteriaScoresSchema.optional(),
});

export const createThesisVersionInputSchema = z
  .object({
    fileName: trimmedRequiredString('اسم ملف النسخة', 3, 240),
    fileSizeBytes: z
      .number({
        required_error: 'حجم الملف مطلوب.',
        invalid_type_error: 'حجم الملف يجب أن يكون رقماً صحيحاً بالبايت.',
      })
      .int('حجم الملف يجب أن يكون رقماً صحيحاً.')
      .min(1, 'حجم الملف لا يمكن أن يكون صفراً أو سالباً.')
      .max(MAX_UPLOAD_BYTES, 'حجم الملف يتجاوز الحد الأقصى المسموح به (20 ميجابايت).'),
    storageType: z.enum(['upload', 'drive']),
    fileUrl: trimmedRequiredString('رابط أو مسار الملف', 4, 1000),
  })
  .superRefine((data, ctx) => {
    if (data.storageType === 'drive') {
      const check = driveUrlSchema.safeParse(data.fileUrl);
      if (!check.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['fileUrl'],
          message:
            check.error.issues[0]?.message ??
            'يرجى إدخال رابط Google Drive صحيح يبدأ بـ https://drive.google.com/',
        });
      }
    }
  });

export const createThesisCommentInputSchema = z.object({
  versionId: trimmedRequiredString('معرف النسخة', 2, 80),
  pageRef: trimmedRequiredString('رقم الصفحة / المرجع', 1, 40),
  body: trimmedRequiredString('نص الملاحظة العلمية', 3, 2000),
});

export const updateExternalQuotaInputSchema = z.object({
  externalActiveCount: z
    .number({
      required_error: 'عدد طلاب الإشراف الخارجي مطلوب.',
      invalid_type_error: 'عدد طلاب الإشراف الخارجي يجب أن يكون رقماً صحيحاً.',
    })
    .int('عدد طلاب الإشراف الخارجي يجب أن يكون رقماً صحيحاً.')
    .min(0, 'عدد طلاب الإشراف الخارجي لا يمكن أن يكون سالباً.')
    .max(15, 'عدد طلاب الإشراف الخارجي يتجاوز الحد الأقصى المسموح.'),
  externalUniversities: z.array(trimmedRequiredString('اسم الجامعة', 2, 120)).default([]),
});

// ============================================================================
// EXTERNAL PORTALS, COMMITTEES, FORM 19, SCHEDULING & ADMIN SCHEMAS
// ============================================================================

export const submitBlindReviewInputSchema = z.object({
  recommendation: z.enum([
    'accept_as_is',
    'accept_minor_revisions',
    'major_revisions',
    'reject',
  ]),
  comments: trimmedRequiredString('الملاحظات والتعديلات العلمية السرية', 10, 4000),
  reportAttachment: z
    .object({
      fileName: trimmedRequiredString('اسم ملف التقرير', 3, 240),
      fileSizeBytes: z.number().int().min(1).max(MAX_UPLOAD_BYTES),
      mimeType: z.string().trim().min(1).max(120),
    })
    .nullable()
    .optional(),
});

export const saveCommitteeForm17InputSchema = z
  .object({
    id: z.string().trim().min(1).optional(),
    thesisId: trimmedRequiredString('الرسالة العلمية', 2, 80),
    chairId: trimmedRequiredString('رئيس اللجنة', 2, 80),
    supervisorId: trimmedRequiredString('المشرف العلمي', 2, 80),
    internalExaminerId: trimmedRequiredString('الممتحن الداخلي', 2, 80),
    externalExaminerName: trimmedRequiredString('اسم الممتحن الخارجي', 4, 140),
    externalExaminerUniversity: trimmedRequiredString('جامعة الممتحن الخارجي', 3, 140),
    externalExaminerNationalId: libyanNationalIdSchema,
    form17Status: z.enum(['draft', 'approved']).default('approved'),
  })
  .superRefine((data, ctx) => {
    if (data.chairId === data.internalExaminerId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['internalExaminerId'],
        message: 'لا يمكن أن يكون رئيس اللجنة هو نفسه الممتحن الداخلي.',
      });
    }
  });

export const submitExaminerForm19InputSchema = z.object({
  status: z.enum(['confirmed', 'submitted']).default('confirmed'),
  preferredDate: isoDateSchema.nullable().optional(),
  preferredDates: z
    .array(preferredDateSlotInputSchema)
    .min(3, 'يرجى تحديد 3 مواعيد مفضلة للمناقشة.')
    .max(3, 'يمكن اقتراح 3 مواعيد كحد أقصى.'),
  notes: trimmedRequiredString('ملاحظات الممتحن الخارجي', 5, 2500),
});

export const submitForm19AvailabilityInputSchema = z.object({
  facultyId: trimmedRequiredString('عضو هيئة التدريس', 2, 80),
  thesisId: trimmedRequiredString('الرسالة العلمية', 2, 80),
  preferredDates: z
    .array(preferredDateSlotInputSchema)
    .min(3, 'يرجى تحديد 3 مواعيد مفضلة للمناقشة.')
    .max(3, 'الحد الأقصى هو 3 مواعيد مفضلة.'),
});

export const createDefenseSessionInputSchema = z
  .object({
    thesisId: trimmedRequiredString('الرسالة العلمية', 2, 80),
    roomId: trimmedRequiredString('قاعة المناقشة', 2, 80),
    committeeId: trimmedRequiredString('لجنة المناقشة', 2, 80),
    date: isoDateSchema,
    startTime: timeHHmmSchema,
    endTime: timeHHmmSchema,
    status: z.enum(['proposed', 'confirmed', 'completed']).default('confirmed'),
  })
  .superRefine((slot, ctx) => {
    if (slot.endTime <= slot.startTime) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endTime'],
        message: 'وقت انتهاء المناقشة يجب أن يكون بعد وقت البداية.',
      });
    }
  });

export const updateSystemSettingsInputSchema = z
  .object({
    activeSemester: trimmedRequiredString('الفصل الدراسي النشط', 3, 80),
    nationalSupervisionCap: z
      .number({ invalid_type_error: 'السقف الوطني للإشراف يجب أن يكون رقماً صحيحاً.' })
      .int('السقف الوطني للإشراف يجب أن يكون رقماً صحيحاً.')
      .min(1, 'السقف الوطني للإشراف يجب أن يكون 1 على الأقل.')
      .max(15, 'السقف الوطني للإشراف لا يمكن أن يتجاوز 15.'),
    blindReviewWindowDays: z
      .number({ invalid_type_error: 'مهلة التقييم السري يجب أن تكون رقماً صحيحاً.' })
      .int('مهلة التقييم السري يجب أن تكون رقماً صحيحاً.')
      .min(7, 'مهلة التقييم السري يجب أن لا تقل عن 7 أيام.')
      .max(90, 'مهلة التقييم السري يجب أن لا تتجاوز 90 يوماً.'),
    matchingWeights: z.object({
      w1: z
        .number({ invalid_type_error: 'وزن تشابه النصوص يجب أن يكون رقماً.' })
        .min(0, 'وزن تشابه النصوص لا يمكن أن يكون سالباً.')
        .max(100, 'وزن تشابه النصوص لا يمكن أن يتجاوز 100.'),
      w2: z
        .number({ invalid_type_error: 'وزن الرغبات يجب أن يكون رقماً.' })
        .min(0, 'وزن الرغبات لا يمكن أن يكون سالباً.')
        .max(100, 'وزن الرغبات لا يمكن أن يتجاوز 100.'),
      w3: z
        .number({ invalid_type_error: 'وزن توازن النصاب يجب أن يكون رقماً.' })
        .min(0, 'وزن توازن النصاب لا يمكن أن يكون سالباً.')
        .max(100, 'وزن توازن النصاب لا يمكن أن يتجاوز 100.'),
    }),
    pdfHeaderUniversity: trimmedRequiredString('ترويسة الجامعة', 3, 180),
    pdfHeaderFaculty: trimmedRequiredString('ترويسة الكلية', 3, 180),
    pdfHeaderDepartment: trimmedRequiredString('ترويسة القسم', 3, 180),
  })
  .superRefine((data, ctx) => {
    const { w1, w2, w3 } = data.matchingWeights;
    const sum = w1 + w2 + w3;
    const isNormalizedUnit = w1 <= 1 && w2 <= 1 && w3 <= 1 && Math.abs(sum - 1) <= 0.005;
    const isPercentageSum = Math.abs(sum - 100) <= 0.01;
    if (!isNormalizedUnit && !isPercentageSum) {
      const displaySum = w1 <= 1 && w2 <= 1 && w3 <= 1 ? Math.round(sum * 100) : Math.round(sum);
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['matchingWeights'],
        message: `مجموع أوزان المطابقة الذكية يجب أن يساوي 100% بالضبط (المجموع الحالي ${displaySum}%).`,
      });
    }
  });

export const importCsvRecordsInputSchema = z.object({
  target: z.enum(['faculty', 'rooms', 'students']),
  rows: z
    .array(z.record(z.string()))
    .min(1, 'ملف البيانات لا يحتوي على أي صفوف صالحة للاستيراد.'),
});

// ============================================================================
// COORDINATOR CRUD SCHEMAS (R12: FACULTY, STUDENTS, ROOMS)
// ============================================================================

export const academicRankEnum = z.enum(['أستاذ', 'أستاذ مشارك', 'أستاذ مساعد', 'محاضر']);

export const createCoordinatorFacultySchema = z.object({
  fullName: trimmedRequiredString('الاسم الكامل', 3, 120),
  email: arabicEmailSchema,
  initialPassword: trimmedRequiredString('كلمة المرور المبدئية', 8, 128),
  academicRank: academicRankEnum,
  department: trimmedRequiredString('القسم العلمي', 2, 120).optional(),
  specializations: z
    .array(trimmedRequiredString('الوسم التخصصي', 2, 80))
    .min(3, 'يرجى تحديد من 3 إلى 5 وسوم تخصصية دقيقة.')
    .max(5, 'الحد الأقصى للوسوم التخصصية هو 5 وسوم.'),
  externalQuota: z
    .number({ invalid_type_error: 'النصاب الخارجي يجب أن يكون رقماً صحيحاً.' })
    .int('النصاب الخارجي يجب أن يكون رقماً صحيحاً.')
    .min(0, 'النصاب الخارجي لا يمكن أن يكون سالباً.')
    .max(7, 'النصاب الخارجي لا يمكن أن يتجاوز السقف الوطني (7).'),
  externalUniversities: z.array(trimmedRequiredString('اسم الجامعة', 2, 120)).default([]),
  whatsapp: libyanPhoneSchema.optional(),
  bio: z.string().trim().max(1000, 'النبذة تتجاوز 1000 حرف.').optional(),
});

export const updateCoordinatorFacultySchema = z.object({
  fullName: trimmedRequiredString('الاسم الكامل', 3, 120).optional(),
  academicRank: academicRankEnum.optional(),
  department: trimmedRequiredString('القسم العلمي', 2, 120).optional(),
  specializations: z
    .array(trimmedRequiredString('الوسم التخصصي', 2, 80))
    .min(3, 'يرجى تحديد من 3 إلى 5 وسوم تخصصية دقيقة.')
    .max(5, 'الحد الأقصى للوسوم التخصصية هو 5 وسوم.')
    .optional(),
  externalQuota: z
    .number({ invalid_type_error: 'النصاب الخارجي يجب أن يكون رقماً صحيحاً.' })
    .int('النصاب الخارجي يجب أن يكون رقماً صحيحاً.')
    .min(0, 'النصاب الخارجي لا يمكن أن يكون سالباً.')
    .max(7, 'النصاب الخارجي لا يمكن أن يتجاوز السقف الوطني (7).')
    .optional(),
  externalUniversities: z.array(trimmedRequiredString('اسم الجامعة', 2, 120)).optional(),
  whatsapp: libyanPhoneSchema.optional(),
  bio: z.string().trim().max(1000, 'النبذة تتجاوز 1000 حرف.').optional(),
});

export const toggleActiveStatusSchema = z.object({
  isActive: z.boolean({ required_error: 'حالة التفعيل مطلوبة.' }),
});

export const createCoordinatorStudentSchema = z.object({
  fullName: trimmedRequiredString('الاسم الكامل', 3, 120),
  email: arabicEmailSchema,
  initialPassword: trimmedRequiredString('كلمة المرور المبدئية', 8, 128),
  studentNumber: trimmedRequiredString('رقم القيد', 3, 40),
  gpa: z
    .number({
      required_error: 'المعدل التراكمي مطلوب.',
      invalid_type_error: 'المعدل التراكمي يجب أن يكون رقماً.',
    })
    .min(0, 'المعدل التراكمي لا يمكن أن يكون سالباً.')
    .max(4, 'المعدل التراكمي لا يمكن أن يتجاوز 4.00.'),
  specialization: trimmedRequiredString('المسار / التخصص', 2, 120),
  enrollmentSemester: trimmedRequiredString('فصل القيد', 3, 60).optional(),
  whatsapp: libyanPhoneSchema.optional(),
});

export const updateCoordinatorStudentSchema = z.object({
  fullName: trimmedRequiredString('الاسم الكامل', 3, 120).optional(),
  studentNumber: trimmedRequiredString('رقم القيد', 3, 40).optional(),
  gpa: z
    .number({ invalid_type_error: 'المعدل التراكمي يجب أن يكون رقماً.' })
    .min(0, 'المعدل التراكمي لا يمكن أن يكون سالباً.')
    .max(4, 'المعدل التراكمي لا يمكن أن يتجاوز 4.00.')
    .optional(),
  specialization: trimmedRequiredString('المسار / التخصص', 2, 120).optional(),
  enrollmentSemester: trimmedRequiredString('فصل القيد', 3, 60).optional(),
  whatsapp: libyanPhoneSchema.optional(),
});

export const createCoordinatorRoomSchema = z.object({
  code: trimmedRequiredString('رمز القاعة', 2, 30),
  name: trimmedRequiredString('اسم القاعة', 2, 120),
  building: trimmedRequiredString('المبنى', 2, 120),
  capacity: z
    .number({
      required_error: 'السعة مطلوبة.',
      invalid_type_error: 'السعة يجب أن تكون رقماً صحيحاً.',
    })
    .int('السعة يجب أن تكون رقماً صحيحاً.')
    .min(5, 'السعة يجب أن لا تقل عن 5 مقاعد.')
    .max(500, 'السعة تتجاوز الحد المسموح.'),
  hasProjector: z.boolean().default(true),
  hasVideoConf: z.boolean().default(false),
  isAvailable: z.boolean().default(true),
});

export const updateCoordinatorRoomSchema = z.object({
  code: trimmedRequiredString('رمز القاعة', 2, 30).optional(),
  name: trimmedRequiredString('اسم القاعة', 2, 120).optional(),
  building: trimmedRequiredString('المبنى', 2, 120).optional(),
  capacity: z
    .number({ invalid_type_error: 'السعة يجب أن تكون رقماً صحيحاً.' })
    .int('السعة يجب أن تكون رقماً صحيحاً.')
    .min(5, 'السعة يجب أن لا تقل عن 5 مقاعد.')
    .max(500, 'السعة تتجاوز الحد المسموح.')
    .optional(),
  hasProjector: z.boolean().optional(),
  hasVideoConf: z.boolean().optional(),
  isAvailable: z.boolean().optional(),
  force: z.boolean().optional(),
});

// ============================================================================
// STRUCTURED ARABIC ERROR FORMATTER
// ============================================================================

export interface StructuredArabicError {
  code: string;
  message: string;
  fieldErrors: Record<string, string>;
}

export function formatZodErrorToArabic(error: ZodError): StructuredArabicError {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const pathKey = issue.path.length > 0 ? issue.path.join('.') : '_form';
    if (!fieldErrors[pathKey]) {
      fieldErrors[pathKey] = issue.message;
    }
  }
  const firstMessage =
    Object.values(fieldErrors)[0] ?? 'البيانات المدخلة غير صالحة، يرجى التحقق من الحقول المطلوبة.';
  return {
    code: 'VALIDATION_ERROR',
    message: firstMessage,
    fieldErrors,
  };
}
