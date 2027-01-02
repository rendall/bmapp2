<script lang="ts">
  import { Icon, type LucideProps } from '@lucide/svelte'
  let props: LucideProps = $props()
</script>

<Icon iconNode={[]} {...props} class="lucide-tumbler">
  <path d="M3 5h18l-2 14H5zM4 13h5m5 0h6" />
  <rect x="9" y="9" width="6" height="6" rx="1" transform="rotate(25 12 12)" />
</Icon>
