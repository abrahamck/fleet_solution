import { z } from 'zod';

export const alphaStep2Schema = z
  .object({
    roadblocks: z
      .array(z.string().trim().min(1))
      .min(1, 'Please select at least one roadblock first!'),
    customRoadblock: z.string().optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (
      data.roadblocks.includes('Other') &&
      (!data.customRoadblock || data.customRoadblock.trim().length === 0)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Please specify your custom roadblock.',
        path: ['customRoadblock'],
      });
    }
  });

export const alphaStep3Schema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Please enter a valid business email address.')
    .email('Please enter a valid business email address.'),
});

export type AlphaStep2Values = z.infer<typeof alphaStep2Schema>;
export type AlphaStep3Values = z.infer<typeof alphaStep3Schema>;
