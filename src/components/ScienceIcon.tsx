import {
  BookOpen,
  Compass,
  FileCheck2,
  FolderSearch,
  Globe2,
  HeartHandshake,
  Landmark,
  Layers,
  Library,
  Megaphone,
  Scale,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  Feather,
} from 'lucide-react';
import React from 'react';

const ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  BookOpen,
  ScrollText,
  ShieldCheck,
  Scale,
  Compass,
  Layers,
  Sun,
  Landmark,
  Feather,
  Megaphone,
  HeartHandshake,
  Sparkles,
  FileCheck2,
  Globe2,
  Users,
  Library,
  FolderSearch,
};

export const ScienceIcon: React.FC<{ name: string; className?: string }> = ({
  name,
  className = 'w-5 h-5',
}) => {
  const Icon = ICON_MAP[name] || BookOpen;
  return <Icon className={className} />;
};
