<script lang="ts">
  import { Icon, type LucideProps } from '@lucide/svelte'
  let props: LucideProps = $props()
</script>

<Icon iconNode={[]} {...props} class="lucide-yoga">
  <circle cx="12" cy="4" r="2" />
  <path d="M2 14c6 0 5-5 10-5s4 5 10 5M12 9v7M15 20 6 16c-4-1-4 4 0 4h3l9-4c4-1 4 4 0 4h-3" />
</Icon>
