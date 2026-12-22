// Progress of article-writer replies, kept in Netlify Blobs while Claude works.
import { getStore } from '@netlify/blobs';

export type Job = {
  email: string;
  status: 'running' | 'done' | 'error';
  text: string;
  activity: string;
  error?: string;
  updated: number;
};

export const jobs = () => getStore({ name: 'writer-jobs', consistency: 'strong' });
