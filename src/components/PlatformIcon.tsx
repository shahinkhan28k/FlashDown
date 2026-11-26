import React from 'react';
import {
  AtSign,
  Bookmark,
  Camera,
  Download,
  Film,
  Ghost,
  MessageCircle,
  Music,
  Play,
  Radio,
  Share2,
  Video,
} from 'lucide-react';
import type { PlatformId } from '../types/media';

interface PlatformIconProps {
  platform: PlatformId;
  className?: string;
}

export const PlatformIcon: React.FC<PlatformIconProps> = ({ platform, className = 'w-8 h-8' }) => {
  switch (platform) {
    case 'youtube':
      return (
        <div className={`rounded-xl border-2 border-[#FF2D2D]/80 flex items-center justify-center text-[#FF2D2D] ${className}`}>
          <Play className="w-1/2 h-1/2 fill-current" />
        </div>
      );
    case 'whatsapp':
      return (
        <div className={`rounded-full border-2 border-[#25D366]/80 flex items-center justify-center text-[#25D366] ${className}`}>
          <MessageCircle className="w-1/2 h-1/2" />
        </div>
      );
    case 'facebook':
      return (
        <div className={`rounded-xl border-2 border-[#1877F2]/80 flex items-center justify-center text-[#1877F2] font-display font-extrabold ${className}`}>
          <span className="text-base leading-none">f</span>
        </div>
      );
    case 'twitter':
      return (
        <div className={`rounded-full border-2 border-zinc-400/70 flex items-center justify-center text-zinc-200 font-display font-bold ${className}`}>
          <span className="text-sm leading-none">𝕏</span>
        </div>
      );
    case 'tiktok':
      return (
        <div className={`rounded-xl border-2 border-[#25F4EE]/80 flex items-center justify-center text-[#25F4EE] ${className}`}>
          <Music className="w-1/2 h-1/2" />
        </div>
      );
    case 'instagram':
      return (
        <div className={`rounded-xl border-2 border-[#E1306C]/80 flex items-center justify-center text-[#E1306C] ${className}`}>
          <Camera className="w-1/2 h-1/2" />
        </div>
      );
    case 'pinterest':
      return (
        <div className={`rounded-full border-2 border-[#E60023]/80 flex items-center justify-center text-[#E60023] ${className}`}>
          <Bookmark className="w-1/2 h-1/2" />
        </div>
      );
    case 'kwai':
      return (
        <div className={`rounded-xl border-2 border-[#FF6B00]/80 flex items-center justify-center text-[#FF6B00] ${className}`}>
          <Video className="w-1/2 h-1/2" />
        </div>
      );
    case 'threads':
      return (
        <div className={`rounded-full border-2 border-zinc-300/70 flex items-center justify-center text-zinc-200 ${className}`}>
          <AtSign className="w-1/2 h-1/2" />
        </div>
      );
    case 'snapchat':
      return (
        <div className={`rounded-full border-2 border-[#FFFC00]/80 flex items-center justify-center text-[#FFFC00] ${className}`}>
          <Ghost className="w-1/2 h-1/2" />
        </div>
      );
    case 'dailymotion':
      return (
        <div className={`rounded-full border-2 border-purple-400/80 flex items-center justify-center text-purple-300 ${className}`}>
          <Film className="w-1/2 h-1/2" />
        </div>
      );
    case 'soundcloud':
      return (
        <div className={`rounded-xl border-2 border-[#FF5500]/80 flex items-center justify-center text-[#FF5500] ${className}`}>
          <Radio className="w-1/2 h-1/2" />
        </div>
      );
    case 'direct':
    default:
      return (
        <div className={`rounded-xl border-2 border-[#FFD21F]/80 flex items-center justify-center text-[#FFD21F] ${className}`}>
          {platform === 'direct' ? <Download className="w-1/2 h-1/2" /> : <Share2 className="w-1/2 h-1/2" />}
        </div>
      );
  }
};
