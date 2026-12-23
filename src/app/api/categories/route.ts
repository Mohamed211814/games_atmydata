import { NextResponse } from 'next/server';
import { readData, writeData } from '@/lib/db';
import { logActivity } from '@/lib/activity';
import { Category } from '@/types';

export async function GET() {
  try {
    const data = readData();
    return NextResponse.json(data.categories);
  } catch (error) {
    console.error('GET categories error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name } = body;

    if (!name || typeof name !== 'string' || name.trim() === '') {
      return NextResponse.json({ error: 'Category name is required' }, { status: 400 });
    }

    const data = readData();
    
    // Check if category name already exists (case-insensitive)
    const exists = data.categories.some(
      (c) => c.name.toLowerCase() === name.trim().toLowerCase()
    );
    if (exists) {
      return NextResponse.json({ error: 'Category already exists' }, { status: 400 });
    }

    const newCategory: Category = {
      id: Date.now(),
      name: name.trim(),
    };

    data.categories.push(newCategory);
    writeData(data);
    logActivity('category', `Added category "${newCategory.name}"`);

    return NextResponse.json(newCategory, { status: 201 });
  } catch (error) {
    console.error('POST categories error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const { id } = body;

    const parsedId = typeof id === 'string' ? parseInt(id, 10) : Number(id);

    if (id === undefined || id === null || isNaN(parsedId)) {
      return NextResponse.json({ error: 'A valid Category ID is required' }, { status: 400 });
    }

    const data = readData();
    const categoryIndex = data.categories.findIndex((c) => c.id === parsedId);

    if (categoryIndex === -1) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 });
    }

    // Check if any products are assigned to this category
    const hasProducts = data.products.some((p) => p.categoryId === parsedId);
    if (hasProducts) {
      return NextResponse.json(
        { error: 'Cannot delete category as it is currently assigned to active products' },
        { status: 400 }
      );
    }

    data.categories.splice(categoryIndex, 1);
    writeData(data);

    return NextResponse.json({ success: true, message: 'Category deleted successfully' });
  } catch (error) {
    console.error('DELETE categories error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
