// Safe configuration using environment variables and placeholders only (zero findings expected)
export const safeConfig = {
  awsKey: process.env.AWS_ACCESS_KEY_ID,
  stripeKey: process.env.STRIPE_SECRET_KEY,
  apiKey: 'your_api_key_here',
  sampleToken: 'placeholder_token_value',
  dbUrl: 'postgres://user:example_password@localhost:5432/db',
};
