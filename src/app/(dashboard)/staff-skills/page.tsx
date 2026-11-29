'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  RefreshCw,
  Search,
  Star,
  StarOff,
  CheckCircle2,
  Users,
  Award,
  TrendingUp,
  Zap,
  ChevronDown,
  ChevronUp,
  BadgeCheck,
  Clock,
} from 'lucide-react';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { usersApi } from '@/services/api/users.api';
import { useToast } from '@/components/ui/Toast';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { cn } from '@/lib/utils';
import {
  staffSkillsApi,
  SkillCategory,
  StaffSkill,
  SkillStats,
} from '@/services/api/staff-skills.api';
import { UserProfile } from '@/types/auth';

const LEVEL_CONFIG = [
  { level: 1, label: 'Cơ bản', color: 'text-slate-600 dark:text-slate-300', bg: 'bg-slate-100 dark:bg-slate-800' },
  { level: 2, label: 'Trung cấp', color: 'text-sky-700 dark:text-sky-300', bg: 'bg-sky-50 dark:bg-sky-500/15' },
  { level: 3, label: 'Thành thạo', color: 'text-emerald-700 dark:text-emerald-300', bg: 'bg-emerald-50 dark:bg-emerald-500/15' },
  { level: 4, label: 'Chuyên sâu', color: 'text-brand-700 dark:text-brand-300', bg: 'bg-brand-50 dark:bg-brand-500/15' },
  { level: 5, label: 'Xuất sắc', color: 'text-amber-700 dark:text-amber-300', bg: 'bg-amber-50 dark:bg-amber-500/15' },
];

function getLevelConfig(level: number) {
  return LEVEL_CONFIG[Math.min(Math.max(level, 1), 5) - 1];
}

function StarRating({
  level,
  interactive = false,
  onChange,
}: {
  level: number;
  interactive?: boolean;
  onChange?: (level: number) => void;
}) {
  const [hovered, setHovered] = useState(0);
  const display = hovered || level;

  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <button
          key={s}
          type="button"
          disabled={!interactive}
          onClick={() => interactive && onChange?.(s)}
          onMouseEnter={() => interactive && setHovered(s)}
          onMouseLeave={() => interactive && setHovered(0)}
          className={cn(
            'transition-transform',
            interactive ? 'cursor-pointer hover:scale-110' : 'cursor-default',
          )}
        >
          {s <= display ? (
            <Star
              className={cn(
                'h-4 w-4',
                s <= level
                  ? 'fill-amber-400 text-amber-400'
                  : 'fill-amber-200 text-amber-200',
              )}
            />
          ) : (
            <StarOff className="h-4 w-4 text-slate-300 dark:text-slate-600" />
          )}
        </button>
      ))}
    </div>
  );
}

const fieldCls =
  'w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/25 disabled:opacity-50';

function SkillModal({
  skill,
  userId,
  categories,
  onClose,
  onSaved,
}: {
  skill?: StaffSkill | null;
  userId: number;
  categories: SkillCategory[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { success, error } = useToast();
  const [form, setForm] = useState({
    skillId: skill?.skillId ?? (categories[0]?.id ?? 0),
    level: skill?.level ?? 1,
    yearsExp: skill?.yearsExp ?? '',
    certificate: skill?.certificate ?? '',
    note: skill?.note ?? '',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.skillId) {
      error('Lỗi', 'Vui lòng chọn kỹ năng');
      return;
    }

    setSubmitting(true);
    try {
      await staffSkillsApi.upsertSkill(userId, {
        skillId: Number(form.skillId),
        level: form.level,
        yearsExp: form.yearsExp ? Number(form.yearsExp) : undefined,
        certificate: form.certificate || undefined,
        note: form.note || undefined,
      });
      success('Thành công', `Đã ${skill ? 'cập nhật' : 'thêm'} kỹ năng`);
      onSaved();
      onClose();
    } catch (err: unknown) {
      error('Lỗi', err instanceof Error ? err.message : 'Đã xảy ra lỗi');
    } finally {
      setSubmitting(false);
    }
  };

  const levelCfg = getLevelConfig(form.level);

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={skill ? 'Cập nhật kỹ năng nhân viên' : 'Thêm kỹ năng mới'}
      subtitle="Hồ sơ năng lực & kinh nghiệm chuyên môn"
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Danh mục kỹ năng *
          </label>
          <select
            value={form.skillId}
            onChange={(e) => setForm({ ...form, skillId: Number(e.target.value) })}
            disabled={!!skill}
            className={fieldCls}
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Mức độ thành thạo
          </label>
          <div className="flex items-center gap-3">
            <StarRating level={form.level} interactive onChange={(l) => setForm({ ...form, level: l })} />
            <span className={cn('tabular-nums text-xs font-semibold px-2.5 py-1 rounded-md', levelCfg.bg, levelCfg.color)}>
              {form.level}/5 — {levelCfg.label}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Số năm kinh nghiệm
            </label>
            <input
              type="number"
              min={0}
              step={0.5}
              value={form.yearsExp}
              onChange={(e) => setForm({ ...form, yearsExp: e.target.value })}
              placeholder="VD: 2.5"
              className={`tabular-nums ${fieldCls}`}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Chứng chỉ
            </label>
            <input
              type="text"
              value={form.certificate}
              onChange={(e) => setForm({ ...form, certificate: e.target.value })}
              placeholder="Tên chứng chỉ..."
              className={fieldCls}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Ghi chú
          </label>
          <textarea
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
            rows={2}
            placeholder="Ghi chú về kỹ năng này..."
            className={`${fieldCls} resize-none`}
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" isLoading={submitting}>
            {skill ? 'Cập nhật' : 'Thêm kỹ năng'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function StaffSkillCard({
  staff,
  skills,
  skillCategories,
  isAdmin,
  onAddSkill,
  onEditSkill,
  onRemoveSkill,
  onVerify,
}: {
  staff: UserProfile;
  skills: StaffSkill[];
  skillCategories: SkillCategory[];
  isAdmin: boolean;
  onAddSkill: (staffId: number) => void;
  onEditSkill: (staffId: number, skill: StaffSkill) => void;
  onRemoveSkill: (staffId: number, skillId: number) => void;
  onVerify: (entryId: number) => void;
}) {
  const { user } = useAuth();
  const canEdit = isAdmin || String(user?.id) === String(staff.id);
  const canVerify = isAdmin && String(user?.id) !== String(staff.id);
  const [expanded, setExpanded] = useState(false);
  const avgLevel = skills.length > 0 ? skills.reduce((s, sk) => s + sk.level, 0) / skills.length : 0;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 transition-colors">
      <div className="flex items-center justify-between p-4 gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={cn(
              'h-9.5 w-9.5 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 uppercase',
              staff.role === 'ADMIN'
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                : 'bg-brand-600 text-[#E8A700]',
            )}
          >
            {staff.fullName?.slice(0, 2) ?? 'NV'}
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
              {staff.fullName}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{staff.email}</div>
          </div>
        </div>

        <div className="tabular-nums flex items-center gap-3 shrink-0">
          {skills.length > 0 && (
            <div className="text-center hidden sm:block">
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                {avgLevel.toFixed(1)}
              </div>
              <div className="text-[11px] text-slate-400">trung bình</div>
            </div>
          )}
          <div className="text-center">
            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{skills.length}</div>
            <div className="text-[11px] text-slate-400">kỹ năng</div>
          </div>
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            aria-label="Mở rộng danh sách kỹ năng"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {!expanded && skills.length > 0 && (
        <div className="px-4 pb-3.5 flex flex-wrap gap-1.5">
          {skills.slice(0, 4).map((sk) => {
            const cfg = getLevelConfig(sk.level);
            const cat = skillCategories.find((c) => c.id === sk.skillId);
            return (
              <span
                key={sk.id}
                className={cn(
                  'text-[11px] font-semibold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1',
                  cfg.bg,
                  cfg.color,
                )}
              >
                <span>{cat?.name ?? 'Kỹ năng'}</span>
                <span className="inline-flex items-center">
                  {Array.from({ length: Math.min(Math.max(sk.level, 1), 5) }).map((_, i) => (
                    <Star key={i} className="h-2.5 w-2.5 fill-current" />
                  ))}
                </span>
              </span>
            );
          })}
          {skills.length > 4 && (
            <span className="tabular-nums text-[11px] text-slate-500 px-2 py-0.5">
              +{skills.length - 4} khác
            </span>
          )}
        </div>
      )}

      {expanded && (
        <div className="border-t border-slate-100 dark:border-slate-800">
          {skills.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-500 dark:text-slate-400">
              Nhân viên này chưa có kỹ năng nào được gán.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {skills.map((sk) => {
                const cfg = getLevelConfig(sk.level);
                const cat = skillCategories.find((c) => c.id === sk.skillId);
                return (
                  <div key={sk.id} className="px-4 py-3 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {cat?.name}
                        </span>
                        {sk.verifiedAt && (
                          <BadgeCheck className="h-3.5 w-3.5 text-emerald-500" aria-label="Đã xác nhận" />
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <StarRating level={sk.level} />
                        <span className={cn('text-[11px] font-semibold px-1.5 py-0.5 rounded', cfg.bg, cfg.color)}>
                          {cfg.label}
                        </span>
                        {sk.yearsExp && (
                          <span className="tabular-nums text-[11px] text-slate-500 flex items-center gap-0.5">
                            <Clock className="h-3 w-3" /> {sk.yearsExp} năm
                          </span>
                        )}
                        {sk.certificate && (
                          <span className="text-[11px] text-brand-600 dark:text-brand-300 truncate max-w-[130px] inline-flex items-center gap-1">
                            <Award className="h-3 w-3 shrink-0" />
                            <span className="truncate">{sk.certificate}</span>
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {canVerify && !sk.verifiedAt && (
                        <button
                          type="button"
                          onClick={() => onVerify(sk.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          title="Xác nhận kỹ năng"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {canEdit && (
                        <>
                          <button
                            type="button"
                            onClick={() => onEditSkill(Number(staff.id), sk)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title="Sửa kỹ năng"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveSkill(Number(staff.id), sk.skillId)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                            title="Xóa kỹ năng"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {canEdit && (
            <div className="p-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onAddSkill(Number(staff.id))}
                className="w-full flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-brand-600 dark:text-brand-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Thêm kỹ năng cho nhân viên này</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function StaffSkillsPage() {
  const { isAdmin } = useAuth();
  const { success, error } = useToast();

  const [staffList, setStaffList] = useState<UserProfile[]>([]);
  const [skillCategories, setSkillCategories] = useState<SkillCategory[]>([]);
  const [skillMap, setSkillMap] = useState<Record<string, StaffSkill[]>>({});
  const [stats, setStats] = useState<SkillStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const [modalStaffId, setModalStaffId] = useState<number | null>(null);
  const [modalSkill, setModalSkill] = useState<StaffSkill | null>(null);
  const [showModal, setShowModal] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [staff, cats, st] = await Promise.all([
        usersApi.getAllStaff(),
        staffSkillsApi.getCategories(),
        staffSkillsApi.getStats(),
      ]);
      setStaffList(staff);
      setSkillCategories(cats);
      setStats(st);

      const map: Record<string, StaffSkill[]> = {};
      await Promise.all(
        staff.map(async (s: UserProfile) => {
          try {
            map[String(s.id)] = await staffSkillsApi.getSkillsByUser(Number(s.id));
          } catch {
            map[String(s.id)] = [];
          }
        }),
      );
      setSkillMap(map);
    } catch (err: unknown) {
      error('Lỗi tải dữ liệu', err instanceof Error ? err.message : 'Không thể tải dữ liệu');
    } finally {
      setLoading(false);
    }
  }, [error]);

  useEffect(() => {
    void Promise.resolve().then(fetchAll);
  }, [fetchAll]);

  const handleAddSkill = (staffId: number) => {
    setModalStaffId(staffId);
    setModalSkill(null);
    setShowModal(true);
  };

  const handleEditSkill = (staffId: number, skill: StaffSkill) => {
    setModalStaffId(staffId);
    setModalSkill(skill);
    setShowModal(true);
  };

  const handleRemoveSkill = async (staffId: number, skillId: number) => {
    if (!confirm('Xóa kỹ năng này khỏi hồ sơ nhân viên?')) return;
    try {
      await staffSkillsApi.removeSkill(staffId, skillId);
      success('Đã xóa', 'Kỹ năng đã được xóa khỏi hồ sơ');
      void fetchAll();
    } catch (err: unknown) {
      error('Lỗi', err instanceof Error ? err.message : 'Không thể xóa kỹ năng');
    }
  };

  const handleVerify = async (entryId: number) => {
    try {
      await staffSkillsApi.verifySkill(entryId);
      success('Đã xác nhận', 'Kỹ năng đã được xác nhận bởi quản trị viên');
      void fetchAll();
    } catch (err: unknown) {
      error('Lỗi', err instanceof Error ? err.message : 'Không thể xác nhận');
    }
  };

  const filteredStaff = staffList.filter(
    (s) =>
      s.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.email.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <Breadcrumb
        pageTitle="Hồ sơ năng lực nhân sự"
        description="Bản đồ kỹ năng nghiệp vụ và thang năng lực 1–5 sao của đội ngũ nhân viên vận hành."
        actions={
          <Button
            size="sm"
            variant="outline"
            onClick={fetchAll}
            disabled={loading}
            leftIcon={<RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />}
          >
            Làm mới
          </Button>
        }
      />

      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 tabular-nums">
          {[
            { label: 'Danh mục kỹ năng', value: stats.totalSkillCategories, icon: Award, cls: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400' },
            { label: 'Nhân sự có hồ sơ', value: stats.staffWithSkills, icon: Users, cls: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400' },
            { label: 'Cấp độ trung bình', value: stats.averageSkillLevel, icon: TrendingUp, cls: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400' },
            { label: 'Kỹ năng phổ biến', value: stats.topSkill ?? '—', icon: Zap, cls: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300', isText: true },
          ].map((item) => (
            <div
              key={item.label}
              className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-2xs"
            >
              <div className={cn('flex h-9 w-9 items-center justify-center rounded-lg mb-2.5', item.cls)}>
                <item.icon className="h-4 w-4" />
              </div>
              <p
                className={cn(
                  'font-bold text-slate-900 dark:text-slate-100',
                  item.isText ? 'text-sm leading-snug' : 'text-2xl',
                )}
              >
                {item.value}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Search */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-2xs">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm nhân viên theo họ tên hoặc email..."
            className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/25"
          />
        </div>
      </div>

      {/* Staff Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
            >
              <div className="h-10 w-full rounded-lg ops-skeleton" />
              <div className="h-6 w-2/3 rounded ops-skeleton" />
            </div>
          ))}
        </div>
      ) : filteredStaff.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500 gap-2">
          <Users className="h-10 w-10 text-slate-300 dark:text-slate-600" />
          <p className="text-sm">Không tìm thấy nhân viên nào.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredStaff.map((s) => (
            <StaffSkillCard
              key={s.id}
              staff={s}
              skills={skillMap[String(s.id)] ?? []}
              skillCategories={skillCategories}
              isAdmin={isAdmin}
              onAddSkill={handleAddSkill}
              onEditSkill={handleEditSkill}
              onRemoveSkill={handleRemoveSkill}
              onVerify={handleVerify}
            />
          ))}
        </div>
      )}

      {showModal && modalStaffId !== null && (
        <SkillModal
          skill={modalSkill}
          userId={modalStaffId}
          categories={skillCategories}
          onClose={() => {
            setShowModal(false);
            setModalStaffId(null);
            setModalSkill(null);
          }}
          onSaved={fetchAll}
        />
      )}
    </div>
  );
}
