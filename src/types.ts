export interface CPUStats {
  percent: number;
  per_core_percent: number[];
  count: number;
  freq_mhz: number | null;
  freq_max_mhz: number | null;
  load_avg: number[] | null;
  temp_celsius: number | null;
}

export interface RAMStats {
  total_gb: number;
  available_gb: number;
  used_gb: number;
  percent: number;
  swap_total_gb: number;
  swap_used_gb: number;
  swap_percent: number;
  error?: string;
}

export interface DiskStats {
  total_gb: number;
  used_gb: number;
  free_gb: number;
  percent: number;
  read_mb: number | null;
  write_mb: number | null;
}

export interface GPUStats {
  gpu_id: number;
  name: string;
  load_percent: number | null;
  memory_used_gb: number | null;
  memory_total_gb: number;
  memory_percent: number | null;
  temp_celsius: number | null;
  power_w?: number | null;
  power_limit_w?: number | null;
  clock_sm_mhz?: number | null;
  clock_mem_mhz?: number | null;
  fan_percent?: number | null;
}

export interface DiskInfo {
  mount: string;
  device: string;
  fstype: string;
  total_gb: number;
  used_gb: number;
  free_gb: number;
  percent: number;
}

export interface NetworkStats {
  rx_bytes_s?: number;
  tx_bytes_s?: number;
  rx_total_gb?: number;
  tx_total_gb?: number;
  error?: string;
}

export interface ProcessStats {
  cpu_percent: number;
  memory_mb: number;
  memory_percent: number;
  num_threads: number;
  num_fds: number | null;
}

export interface SystemInfoStats {
  hostname: string;
  os: string;
  kernel: string;
  cpu_model: string | null;
  boot_time: number;
  uptime_seconds: number;
  battery_percent: number | null;
  battery_plugged: boolean | null;
}

export interface SystemStats {
  cpu: CPUStats;
  ram: RAMStats;
  disk: DiskStats;
  disks: DiskInfo[];
  gpus: GPUStats[];
  network: NetworkStats;
  process: ProcessStats;
  system: SystemInfoStats;
  timestamp: number;
}

export interface TopProcess {
  pid: number;
  name: string;
  cpu_percent: number;
  memory_mb: number;
  memory_percent: number;
  gpu_memory_mb: number | null;
  gpu_id: number | null;
  /** Rule-resolved labels; `cmdline` has secrets redacted by the server. */
  group: string;
  project: string;
  cmdline: string;
}

export interface ProcessListResponse {
  processes: TopProcess[];
  total_shown: number;
  total_matched?: number;
  sort_by: string;
  gpu_available: boolean;
  timestamp: number;
}

export type ProcessSortKey = "cpu" | "memory" | "gpu_memory";

export type HistoryRange = "1h" | "24h" | "7d" | "30d" | "all";

/** Per-bucket host usage; `t` is the bucket start in epoch seconds. */
export interface HistoryHostPoint {
  t: number;
  cpu_avg: number;
  cpu_max: number;
  ram_avg: number;
  ram_max: number;
  rx_avg: number;
  rx_max: number;
  tx_avg: number;
  tx_max: number;
}

export interface HistoryGpuPoint {
  t: number;
  gpu: number;
  util_avg: number;
  util_max: number;
  mem_avg_mb: number;
  mem_max_mb: number;
  temp_max: number | null;
}

export interface HistoryProjectPoint {
  t: number;
  project: string;
  cpu_avg: number;
  cpu_max: number;
  ram_avg_mb: number;
  ram_max_mb: number;
  gpu_util_avg: number | null;
  gpu_util_max: number | null;
  gpu_mem_avg_mb: number | null;
  gpu_mem_max_mb: number | null;
}

export interface ProjectTotal {
  project: string;
  cpu_core_hours: number;
  gpu_hours: number | null;
  ram_avg_mb: number;
  gpu_mem_peak_mb: number | null;
  active_hours: number;
  /** Epoch seconds, null if never active in the range. */
  last_active: number | null;
}

export interface HistoryResponse {
  range: HistoryRange;
  bucket: number;
  now: number;
  cpu_count: number;
  gpu_count: number;
  host: HistoryHostPoint[];
  gpus: HistoryGpuPoint[];
  projects: HistoryProjectPoint[];
  totals: ProjectTotal[];
  retention_days: number;
}

export interface HistoryProcess {
  name: string;
  cpu_core_hours: number;
  ram_avg_mb: number;
  gpu_mem_peak_mb: number | null;
}

export interface ProjectRule {
  id: number;
  kind: "group" | "command";
  match: string;
  project: string;
}
