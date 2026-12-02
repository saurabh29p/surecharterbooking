<script setup lang="ts">
import {
  AIRCRAFT_CATEGORIES,
  AIRCRAFT_KIND_LABELS,
  CATEGORY_LABELS,
  OUTREACH_LABELS,
  OUTREACH_STAGES,
  formatDate,
  type AircraftKind,
} from '@shubhjets/shared';
import { onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { cachedApi } from '../../api/cache';
import { ApiError } from '../../api/client';
import SjButton from '../../components/SjButton.vue';
import SjSkeleton from '../../components/SjSkeleton.vue';
import StatusBadge from '../../components/operator/StatusBadge.vue';
import { useAirports } from '../../composables/airports';
import { expiryText, fleetSummary, type OperatorListItem } from '../../composables/operators';
import { useToast } from '../../composables/toast';

const router = useRouter();
const toast = useToast();
const { airports, label: airportLabel } = useAirports();

const STATUS_FILTERS = [
  { key: '', label: 'All' },
  { key: 'VERIFIED,EXPIRING_SOON', label: 'Ready to quote' },
  { key: 'FOUND', label: 'Not verified' },
  { key: 'BLOCKED', label: 'Blocked' },
];

const status = ref('');
const base = ref('');
/** A category ("MIDSIZE") or a whole kind ("kind:HELICOPTER"). */
const category = ref('');
const city = ref('');
const outreach = ref('');
const q = ref('');
const items = ref<OperatorListItem[] | null>(null);
const cities = ref<{ city: string; n: number }[]>([]);
const KINDS = Object.keys(AIRCRAFT_KIND_LABELS) as AircraftKind[];
const filtered = () =>
  !!(status.value || base.value || category.value || city.value || outreach.value || q.value);

async function loadCities() {
  try {
    await cachedApi<{ city: string; n: number }[]>('/operators/cities', (res) => {
      cities.value = res;
    });
  } catch {
    // The city filter just stays empty.
  }
}
let seq = 0;

async function load() {
  const mine = ++seq;
  const params = new URLSearchParams();
  if (status.value) params.set('status', status.value);
  if (base.value) params.set('base', base.value);
  if (category.value.startsWith('kind:')) params.set('kind', category.value.slice(5));
  else if (category.value) params.set('category', category.value);
  if (city.value) params.set('city', city.value);
  if (outreach.value) params.set('outreach', outreach.value);
  if (q.value.trim()) params.set('q', q.value.trim());
  try {
    await cachedApi<OperatorListItem[]>(`/operators?${params}`, (res) => {
      if (mine === seq) items.value = res;
    });
  } catch (e) {
    if (mine === seq) items.value = [];
    toast.error(e instanceof ApiError ? e.message : "Couldn't load operators");
  }
}

onMounted(() => {
  void load();
  void loadCities();
});
watch([status, base, category, city, outreach], () => {
  items.value = null;
  void load();
});
let timer: ReturnType<typeof setTimeout> | undefined;
watch(q, () => {
  clearTimeout(timer);
  timer = setTimeout(load, 250);
});
</script>

<template>
  <div>
    <div class="d-flex justify-content-between align-items-center gap-2 mb-2">
      <h1 class="page-title mb-0">Operators</h1>
      <div class="d-flex gap-1">
        <SjButton variant="ghost" size="sm" @click="router.push('/settings/import?kind=operators')"
          >Import</SjButton
        >
        <SjButton size="sm" @click="router.push('/operators/new')">Add operator</SjButton>
      </div>
    </div>
    <p class="text-secondary small">Only verified operators can be chosen for a leg or a quote.</p>

    <div class="d-flex gap-2 flex-wrap mb-2" role="group" aria-label="Status">
      <button
        v-for="f in STATUS_FILTERS"
        :key="f.key"
        type="button"
        class="sj-chip"
        :class="{ 'is-active': status === f.key }"
        :aria-pressed="status === f.key"
        @click="status = f.key"
      >
        {{ f.label }}
      </button>
    </div>
    <div class="d-flex gap-2 flex-wrap mb-3">
      <input
        v-model="q"
        class="form-control sj-filter"
        type="search"
        placeholder="Search"
        aria-label="Search operators"
      />
      <select v-model="base" class="form-select sj-filter" aria-label="Based at">
        <option value="">Any base</option>
        <option v-for="a in airports" :key="a.iata" :value="a.iata">
          {{ a.city }} ({{ a.iata }})
        </option>
      </select>
      <select v-model="category" class="form-select sj-filter" aria-label="Aircraft category">
        <option value="">Any aircraft</option>
        <option v-for="k in KINDS" :key="k" :value="`kind:${k}`">
          {{ AIRCRAFT_KIND_LABELS[k] }}
        </option>
        <optgroup label="Exact category">
          <option v-for="c in AIRCRAFT_CATEGORIES" :key="c" :value="c">
            {{ CATEGORY_LABELS[c] }}
          </option>
        </optgroup>
      </select>
      <select
        v-if="cities.length"
        v-model="city"
        class="form-select sj-filter"
        aria-label="Office city"
      >
        <option value="">Any city</option>
        <option v-for="c in cities" :key="c.city" :value="c.city">{{ c.city }} ({{ c.n }})</option>
      </select>
      <select v-model="outreach" class="form-select sj-filter" aria-label="Outreach">
        <option value="">Any outreach</option>
        <option v-for="s in OUTREACH_STAGES" :key="s" :value="s">
          {{ OUTREACH_LABELS[s] }}
        </option>
      </select>
    </div>
    <p v-if="items && items.length" class="small text-secondary mb-2" aria-live="polite">
      {{ items.length }} operator{{ items.length === 1 ? '' : 's' }} ·
      {{ items.reduce((n, o) => n + o.aircraftCount, 0) }} aircraft ·
      {{ items.reduce((n, o) => n + o.seatsTotal, 0) }} seats
    </p>

    <SjSkeleton v-if="!items" :lines="4" height="5.5rem" />
    <div v-else-if="items.length === 0" class="card card-body text-center">
      <p class="mb-2">
        {{ filtered() ? 'No operators match these filters.' : 'No operators yet.' }}
      </p>
      <div>
        <SjButton v-if="!filtered()" @click="router.push('/operators/new')"
          >Add your first operator</SjButton
        >
      </div>
    </div>
    <TransitionGroup v-else tag="div" name="sj-list" class="d-grid gap-2">
      <RouterLink
        v-for="o in items"
        :key="o.id"
        :to="`/operators/${o.id}`"
        class="card sj-card-link"
      >
        <div class="card-body d-flex gap-3 align-items-start">
          <div class="flex-fill">
            <div class="d-flex align-items-center gap-2 flex-wrap">
              <span class="fw-bold">{{ o.brand || o.legalName }}</span>
              <StatusBadge :status="o.status" />
              <span
                v-if="o.status === 'FOUND' && o.outreach !== 'NOT_CONTACTED'"
                class="sj-badge sj-badge--muted"
                >{{ OUTREACH_LABELS[o.outreach] }}</span
              >
            </div>
            <div class="text-secondary small mt-1">
              {{ fleetSummary(o.fleet)
              }}<template v-if="o.seatsTotal"> · {{ o.seatsTotal }} seats</template
              ><template v-if="o.bases.length">
                · based {{ o.bases.map(airportLabel).join(', ') }}</template
              ><template v-if="o.city"> · office {{ o.city }}</template>
            </div>
            <div v-if="o.status === 'BLOCKED' || o.status === 'FOUND'" class="small mt-1">
              {{ o.statusReason
              }}<template v-if="o.status === 'FOUND' && o.dgcaListValidUntil">
                · DGCA list: NSOP valid until {{ formatDate(o.dgcaListValidUntil) }}</template
              >
            </div>
            <div
              v-else-if="o.nearestExpiry && o.nearestExpiry.daysLeft <= 60"
              class="small mt-1"
              :class="{ 'text-warning-emphasis': o.nearestExpiry.daysLeft <= 30 }"
            >
              {{ expiryText(o.nearestExpiry) }}
            </div>
            <div v-else class="small mt-1 text-success">✓ Documents valid</div>
            <div class="text-secondary small mt-1">
              {{ o.weddingsDone }} wedding{{ o.weddingsDone === 1 ? '' : 's' }} flown
              <template v-if="o.avgReplyHours !== null">
                · replies in ~{{ o.avgReplyHours }} h</template
              >
              <template v-if="o.dgcaRank"> · DGCA rank {{ o.dgcaRank }}</template>
            </div>
          </div>
          <span aria-hidden="true" class="text-secondary fs-2">›</span>
        </div>
      </RouterLink>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.sj-filter {
  flex: 1 1 150px;
  min-width: 0;
}
</style>
