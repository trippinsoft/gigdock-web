export const hostedIdPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export type HostedSolution = {
  id: string;
  title: string;
  description: string;
  is_creator: boolean;
  share_key: string | null;
};
