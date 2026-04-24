# Este script para o servico local do PostgreSQL no Windows quando ele nao estiver mais em uso.

# Procura servicos com nome ou titulo relacionados ao PostgreSQL.
$postgresService = Get-Service *postgres* -ErrorAction SilentlyContinue |
  Sort-Object Name |
  Select-Object -First 1

# Se nao existir servico do PostgreSQL, falha com uma mensagem clara.
if (-not $postgresService) {
  Write-Error 'Nenhum servico PostgreSQL foi encontrado no Windows.'
  exit 1
}

# Se o servico ja estiver parado, apenas informa o status.
if ($postgresService.Status -eq 'Stopped') {
  Write-Output "Servico PostgreSQL ja esta parado: $($postgresService.Name)"
  exit 0
}

# Para o servico encontrado.
Stop-Service -Name $postgresService.Name

# Aguarda o servico chegar ao estado Stopped antes de encerrar.
$postgresService.WaitForStatus('Stopped', [TimeSpan]::FromSeconds(30))

# Recarrega os dados do servico e informa o resultado final.
$postgresService.Refresh()
Write-Output "Servico PostgreSQL parado: $($postgresService.Name)"
