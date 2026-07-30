import fs from 'fs';
import path from 'path';
import { DataSchema } from '@/types';

const baseDir = process.env.APPDATA_DIR || process.cwd();
const filePath = path.join(baseDir, 'data', 'data.json');

export function readData(): DataSchema {
  try {
    if (!fs.existsSync(filePath)) {
      // Create directories if they don't exist
      const dirPath = path.dirname(filePath);
      if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
      }
      const initialData: DataSchema = { categories: [], products: [] };
      fs.writeFileSync(filePath, JSON.stringify(initialData, null, 2), 'utf-8');
      return initialData;
    }
    const rawData = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(rawData) as DataSchema;
  } catch (error) {
    console.error('Error reading data file:', error);
    return { categories: [], products: [] };
  }
}

export function writeData(data: DataSchema): void {
  try {
    const dirPath = path.dirname(filePath);
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (error) {
    console.error('Error writing data file:', error);
    throw new Error('Failed to persist data updates.');
  }
}
